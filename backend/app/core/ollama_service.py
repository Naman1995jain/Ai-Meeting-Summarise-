import json
import logging
import re
import asyncio
import ollama
from app.config import Settings
from app.core.prompts import (
    UNIVERSAL_ANALYSIS_SYSTEM_PROMPT,
    create_universal_analysis_prompt,
    create_title_prompt,
    validate_content
)

logger = logging.getLogger(__name__)

class OllamaService:
    """Handles interactions with Ollama models (Mistral, etc.)"""

    def __init__(self):
        self.settings = Settings()
        # Ollama client will use default localhost:11434 unless configured otherwise
        self.client = ollama.AsyncClient(host=self.settings.OLLAMA_API_ENDPOINT)

    async def clean_json_response(self, response_text):
        """Remove markdown code fences and extract valid JSON"""
        logger.debug(f"Raw Ollama response: {response_text}")
        # Strip markdown code fences and normalize smart quotes
        cleaned = re.sub(r'```(json|javascript)?\s*', '', response_text)
        cleaned = re.sub(r'\s*```\s*$', '', cleaned)
        # Replace smart/curly quotes with straight quotes which commonly break parsing
        cleaned = cleaned.replace('\u201c', '"').replace('\u201d', '"')
        cleaned = cleaned.replace('\u2018', "'").replace('\u2019', "'")
        cleaned = cleaned.strip()

        # Fast path: try to parse whole cleaned text
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError as e:
            logger.warning(f"Initial JSON parsing failed: {e}")

        # Helper: find all balanced {...} substrings using stack scanning
        candidates = []
        stack = []
        start_idx = None
        for i, ch in enumerate(cleaned):
            if ch == '{':
                if not stack:
                    start_idx = i
                stack.append(i)
            elif ch == '}':
                if stack:
                    stack.pop()
                    if not stack and start_idx is not None:
                        candidates.append((start_idx, i + 1))
                        start_idx = None

        # Try parsing the candidates largest-first (prefer outer-most JSON object)
        if candidates:
            # sort by length descending
            candidates = sorted(candidates, key=lambda r: r[1] - r[0], reverse=True)
            for s, e in candidates:
                candidate = cleaned[s:e]
                try:
                    parsed = json.loads(candidate)
                    return parsed
                except json.JSONDecodeError as ex:
                    logger.debug(f"Candidate JSON parsing failed for span {s}:{e}: {ex}")

        # Last-resort heuristics: try to fix common minor issues (unescaped newlines in strings,
        # trailing commas, single quotes) and try parsing again.
        heur = cleaned
        # remove trailing commas before brace/array ends
        heur = re.sub(r',\s*(\}|\])', r'\1', heur)
        # convert single quotes to double quotes only when they appear to delimit JSON keys/strings
        heur = re.sub(r"(?<=[:\[,\{\s])'([^']*)'(?=[:,\]\}\s])", r'"\1"', heur)
        try:
            return json.loads(heur)
        except json.JSONDecodeError as err:
            logger.error(f"Fallback JSON parsing failed: {err}")
            # Give up with helpful error for debugging
            raise ValueError("Could not extract valid JSON from response")

    async def process_log_text(self, user_input, save_to_file=True):
        """Process and analyze work log text using Ollama with new task structure"""
        
        # Validate transcript
        is_valid, error_message = validate_content(user_input)
        if not is_valid:
            # Raise an exception instead of returning a valid-looking response
            raise ValueError(error_message)
        
        # Create the user prompt using centralized prompt template
        user_prompt = create_universal_analysis_prompt(user_input)
        
        try:
            response = await self.client.chat(
                model=self.settings.OLLAMA_MODEL,
                messages=[
                    {
                        "role": "system",
                        "content": UNIVERSAL_ANALYSIS_SYSTEM_PROMPT
                    },
                    {
                        "role": "user",
                        "content": user_prompt
                    }
                ],
                options={
                    "temperature": 0.2,
                    "top_p": 0.7,
                    "num_predict": 4000,
                }
            )
            
            full_response = response['message']['content']
            result = await self.clean_json_response(full_response)

            # Backwards/forwards compatibility: support both new "content_summary"
            # (used by the unified prompt templates) and legacy "meeting_summary".
            meeting_summary = result.get("meeting_summary", {})
            if not meeting_summary:
                content_summary = result.get("content_summary") or {}
                if content_summary:
                    overview = content_summary.get("overview", "")
                    urgent_items = content_summary.get("urgent_items", [])
                    action_items = content_summary.get("action_items", [])
                    detailed_sections = content_summary.get("detailed_sections", [])
                    key_questions = content_summary.get("key_questions", [])

                    normalized_next_steps = []
                    for item in action_items:
                        if isinstance(item, str):
                            normalized_next_steps.append({"action": item})
                        elif isinstance(item, dict) and "action" in item:
                            normalized_next_steps.append(item)
                        else:
                            normalized_next_steps.append({"action": str(item)})

                    normalized_sections = []
                    if detailed_sections and isinstance(detailed_sections, list):
                        for idx, sec in enumerate(detailed_sections):
                            if isinstance(sec, dict):
                                title = sec.get("section_title") or sec.get("title") or f"Section {idx+1}"
                                status = sec.get("priority") or sec.get("status") or "In Progress"
                                details = sec.get("details", [])
                                if isinstance(details, list):
                                    content = "\n".join([f"• {d}" for d in details if d])
                                else:
                                    content = str(details)
                                normalized_sections.append({"section_title": title, "status": status, "content": content})
                            elif isinstance(sec, str):
                                normalized_sections.append({"section_title": f"Section {idx+1}", "status": "In Progress", "content": sec})
                            else:
                                normalized_sections.append({"section_title": f"Section {idx+1}", "status": "In Progress", "content": str(sec)})

                    meeting_summary = {
                        "quick_recap": overview,
                        "urgent_items": urgent_items if isinstance(urgent_items, list) else [],
                        "next_steps": normalized_next_steps,
                        "summary_sections": normalized_sections,
                        "key_questions": key_questions if isinstance(key_questions, list) else []
                    }
                    result["meeting_summary"] = meeting_summary
            
            # Normalize next_steps to ensure it's an array of objects
            next_steps = meeting_summary.get("next_steps", [])
            if next_steps and isinstance(next_steps, list):
                normalized_next_steps = []
                for step in next_steps:
                    if isinstance(step, str):
                        # Convert string to object format
                        normalized_next_steps.append({"action": step})
                    elif isinstance(step, dict) and "action" in step:
                        normalized_next_steps.append(step)
                    else:
                        # Handle other formats
                        normalized_next_steps.append({"action": str(step)})
                meeting_summary["next_steps"] = normalized_next_steps

            # Normalize summary_sections to ensure it's an array of section objects
            summary_sections = meeting_summary.get("summary_sections", [])
            normalized_sections = []
            if summary_sections:
                # If it's a single dict, wrap it
                if isinstance(summary_sections, dict):
                    summary_sections = [summary_sections]

                # If it's a JSON string, try to parse it
                if isinstance(summary_sections, str):
                    try:
                        parsed = json.loads(summary_sections)
                        if isinstance(parsed, dict):
                            summary_sections = [parsed]
                        elif isinstance(parsed, list):
                            summary_sections = parsed
                        else:
                            summary_sections = [{"section_title": "Summary", "status": "In Progress", "content": str(parsed)}]
                    except Exception:
                        summary_sections = [{"section_title": "Summary", "status": "In Progress", "content": summary_sections}]

                # Normalize list entries
                if isinstance(summary_sections, list):
                    for idx, sec in enumerate(summary_sections):
                        if isinstance(sec, str):
                            normalized_sections.append({"section_title": f"Section {idx+1}", "status": "In Progress", "content": sec})
                        elif isinstance(sec, dict):
                            title = sec.get("section_title") or sec.get("title") or sec.get("heading") or f"Section {idx+1}"
                            status = sec.get("status") or "In Progress"
                            content = sec.get("content") or sec.get("body") or ""
                            normalized_sections.append({"section_title": title, "status": status, "content": content})
                        else:
                            normalized_sections.append({"section_title": f"Section {idx+1}", "status": "In Progress", "content": str(sec)})

            meeting_summary["summary_sections"] = normalized_sections
            
            # Extract title from quick_recap if not provided
            title = result.get("title", meeting_summary.get("quick_recap", "")[:100])

            # If model didn't provide a top-level title, ask the model specifically to generate one
            if not result.get("title"):
                try:
                    title_prompt = create_title_prompt(meeting_summary.get("quick_recap") or user_input)
                    t_resp = await self.client.chat(
                        model=self.settings.OLLAMA_MODEL,
                        messages=[
                            {"role": "system", "content": UNIVERSAL_ANALYSIS_SYSTEM_PROMPT},
                            {"role": "user", "content": title_prompt}
                        ],
                        options={"temperature": 0.2, "num_predict": 128}
                    )
                    title_text = t_resp.get('message', {}).get('content', '').strip()
                    # Clean and take first line
                    title = title_text.splitlines()[0].strip().strip('"').strip("'") if title_text else title
                    # limit to 35 words (allow longer descriptive titles per prompt)
                    words = title.split()
                    if len(words) > 35:
                        title = " ".join(words[:35])
                    # inject into parsed result so storage picks it up
                    try:
                        result["title"] = title
                    except Exception:
                        pass
                except Exception:
                    # if title generation fails, keep previous fallback
                    pass
            
            # Prepare the final structured response
            final_result = {
                "original_input": user_input,
                "title": title,
                "meeting_summary": meeting_summary,
                # Include raw parsed JSON from the model so callers can persist full output
                "original_output": result,
                "project": result.get("project", "Unspecified"),
                "assignee": result.get("assignee", "Unassigned"),
                "status": result.get("status", "In Progress"),
                "model": "ollama"
            }

            return final_result
            
        except Exception as e:
            logger.error(f"Error processing text with Ollama: {e}")
            return {
                "original_input": user_input,
                "title": "Error",
                "meeting_summary": {
                    "quick_recap": f"Failed to process text with Ollama: {str(e)}",
                    "urgent_items": [],
                    "next_steps": [],
                    "summary_sections": [],
                    "key_questions": []
                },
                "project": "Unspecified",
                "assignee": "Unassigned",
                "status": "error",
                "model": "ollama"
            }

    async def summarize_text(self, text: str) -> str:
        """Summarize meeting transcript using Ollama Mistral"""
        prompt = f"""
        Summarize this meeting transcript, capturing all key decisions, action items, and next steps in a concise report. Return only the summary text, no additional formatting or metadata:
        {text}
        """
        
        try:
            response = await self.client.chat(
                model=self.settings.OLLAMA_MODEL,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are an assistant that generates concise meeting summaries. "
                            "Return only the summary text, no JSON, markdown, or extra text."
                        )
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                options={
                    "temperature": 0.5,
                    "top_p": 0.7,
                    "num_predict": 1024,
                }
            )
            
            full_response = response['message']['content']
            # Clean any potential markdown formatting
            cleaned = re.sub(r'```[\s\S]*?```', '', full_response).strip()
            return cleaned or "No summary generated"
            
        except Exception as e:
            logger.error(f"Error summarizing text with Ollama: {e}")
            return f"Error generating summary: {str(e)}"