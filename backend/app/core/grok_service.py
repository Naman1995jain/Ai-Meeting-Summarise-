import json
import logging
import re
from openai import AsyncOpenAI
from app.config import Settings
from app.core.prompts import (
    UNIVERSAL_ANALYSIS_SYSTEM_PROMPT,
    create_universal_analysis_prompt,
    create_title_prompt,
    validate_content
)

logger = logging.getLogger(__name__)

class GrokService:
    """Handles interactions with Groq AI model using OpenAI-compatible API"""

    def __init__(self):
        self.settings = Settings()
        self.client = AsyncOpenAI(
            base_url=self.settings.GROK_API_ENDPOINT,
            api_key=self.settings.GROK_API_KEY
        )

    async def clean_json_response(self, response_text):
        """Remove markdown code fences and extract valid JSON"""
        # Log at INFO so it's visible with default logging level
        logger.info("Raw Groq response: %s", response_text)

        # Remove any fenced code blocks completely (```json ... ```)
        cleaned = re.sub(r'```(?:json|javascript)?[\s\S]*?```', '', response_text, flags=re.IGNORECASE).strip()

        # Also remove any leading/trailing markdown fences left over
        cleaned = re.sub(r'^```+|```+$', '', cleaned).strip()

        # Try parsing the entire cleaned text first
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError as e:
            logger.warning("Initial JSON parsing failed: %s", e)

        # Try to find the largest JSON object in the text by locating the first '{' and last '}'
        first_brace = cleaned.find('{')
        last_brace = cleaned.rfind('}')
        if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
            candidate = cleaned[first_brace:last_brace + 1]
            try:
                return json.loads(candidate)
            except json.JSONDecodeError as e:
                logger.warning("Greedy-brace JSON parsing failed: %s", e)

        # Fall back to searching for any JSON-looking substring (non-greedy) as a last attempt
        json_pattern = r'(\{[\s\S]*?\})'
        match = re.search(json_pattern, cleaned)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError as e:
                logger.warning("Regex JSON parsing failed: %s", e)

        # If we reach here, parsing failed. Log the raw cleaned text for debugging and raise.
        logger.error("Could not extract valid JSON from Groq response. Cleaned text: %s", cleaned)
        raise ValueError("Could not extract valid JSON from response")

    async def process_log_text(self, user_input, save_to_file=True):
        """Process and analyze work log text using Groq with new task structure"""
        
        # Validate transcript
        is_valid, error_message = validate_content(user_input)
        if not is_valid:
            # Raise an exception instead of returning a valid-looking response
            # This will be caught by the route handler and returned as HTTP 400
            raise ValueError(error_message)
        
        # Create the user prompt using centralized prompt template
        user_prompt = create_universal_analysis_prompt(user_input)
        
        # Add Grok-specific instructions to ensure structured output
        grok_specific_instructions = """
        
        **GROK-SPECIFIC REQUIREMENTS:**
        - You MUST include 'action_items' as an array of strings in the JSON, even if empty.
        - You MUST include 'detailed_sections' as an array of objects in the JSON, even if empty.
        - If there are any tasks, next steps, or actions mentioned, put them in 'action_items'.
        - If the content has multiple topics or sections, organize them in 'detailed_sections'.
        - Do not omit these fields; include them as empty arrays if not applicable.
        """
        user_prompt += grok_specific_instructions
        
        try:
            response = await self.client.chat.completions.create(
                model=self.settings.GROK_MODEL,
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
                temperature=0.1,
                top_p=0.7,
                max_tokens=6000,
                stream=False
            )
            
            content = response.choices[0].message.content
            result = await self.clean_json_response(content)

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
                    if action_items and isinstance(action_items, list):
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
                if isinstance(summary_sections, dict):
                    summary_sections = [summary_sections]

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

            # If model didn't provide a top-level title, ask Groq specifically to generate one
            if not result.get("title"):
                try:
                    title_prompt = create_title_prompt(meeting_summary.get("quick_recap") or user_input)
                    t_response = await self.client.chat.completions.create(
                        model=self.settings.GROK_MODEL,
                        messages=[
                            {"role": "system", "content": UNIVERSAL_ANALYSIS_SYSTEM_PROMPT},
                            {"role": "user", "content": title_prompt}
                        ],
                        temperature=0.1,
                        top_p=0.7,
                        max_tokens=256,
                        stream=False
                    )
                    title_text = t_response.choices[0].message.content
                    title_candidate = title_text.splitlines()[0].strip().strip('"').strip("'")
                    words = title_candidate.split()
                    if len(words) > 35:
                        title_candidate = " ".join(words[:35])
                    title = title_candidate or title
                    try:
                        result["title"] = title
                    except Exception:
                        pass
                except Exception:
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
                "model": "groq"
            }
            
            return final_result
            
        except Exception as e:
            logger.error(f"Error processing text with Groq: {e}")
            # Include raw model output when available to aid debugging
            raw_output = None
            try:
                raw_output = content
            except NameError:
                raw_output = None

            return {
                "original_input": user_input,
                "title": "Error",
                "meeting_summary": {
                    "quick_recap": f"Failed to process text with Groq: {str(e)}",
                    "urgent_items": [],
                    "next_steps": [],
                    "summary_sections": [],
                    "key_questions": []
                },
                # include raw parsed/returned model output when available
                "original_output": raw_output,
                "project": "Unspecified",
                "assignee": "Unassigned",
                "status": "error",
                "model": "groq"
            }

    async def summarize_text(self, text: str) -> str:
        """Summarize meeting transcript using Groq API"""
        prompt = f"""
        Summarize this meeting transcript, capturing all key decisions, action items, and next steps in a concise report. Return only the summary text, no additional formatting or metadata:
        {text}
        """
        try:
            response = await self.client.chat.completions.create(
                model=self.settings.GROK_MODEL,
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
                temperature=0.5,
                top_p=0.7,
                max_tokens=500,
                stream=False
            )
            
            content = response.choices[0].message.content
            # Clean up any potential markdown formatting
            cleaned = re.sub(r'```[\s\S]*?```', '', content).strip()
            return cleaned or "No summary generated"
            
        except Exception as e:
            logger.error(f"Error summarizing text with Groq: {e}")
            return f"Error generating summary: {str(e)}"