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

class NvidiaService:
    """Handles interactions with NVIDIA AI model using OpenAI-compatible API"""

    def __init__(self):
        self.settings = Settings()
        self.client = AsyncOpenAI(
            base_url=self.settings.NVIDIA_API_ENDPOINT,
            api_key=self.settings.NVIDIA_API_KEY
        )

    async def clean_json_response(self, response_text):
        """Remove markdown code fences and extract valid JSON"""
        logger.debug(f"Raw NVIDIA response: {response_text}")
        cleaned = re.sub(r'```(json|javascript)?\s*', '', response_text)
        cleaned = re.sub(r'\s*```\s*$', '', cleaned)
        cleaned = cleaned.strip()

        try:
            json_obj = json.loads(cleaned)
            return json_obj
        except json.JSONDecodeError as e:
            logger.warning(f"Initial JSON parsing failed: {e}")
            json_pattern = r'(\{[\s\S]*?\})'
            match = re.search(json_pattern, cleaned)
            if match:
                try:
                    json_obj = json.loads(match.group(1))
                    return json_obj
                except json.JSONDecodeError as e:
                    logger.warning(f"Regex JSON parsing failed: {e}")
            try:
                if cleaned.startswith('{') and not cleaned.endswith('}'):
                    cleaned += '}'
                elif not cleaned.startswith('{') and not cleaned.endswith('}'):
                    cleaned = f'{{{cleaned}}}'
                json_obj = json.loads(cleaned)
                return json_obj
            except json.JSONDecodeError as e:
                logger.error(f"Fallback JSON parsing failed: {e}")
                raise ValueError("Could not extract valid JSON from response")

    async def process_log_text(self, user_input, save_to_file=True):
        """Process and analyze work log text using NVIDIA with new task structure"""
        
        # Validate transcript
        is_valid, error_message = validate_content(user_input)
        if not is_valid:
            # Raise an exception instead of returning a valid-looking response
            raise ValueError(error_message)
        
        # Create the user prompt using centralized prompt template
        user_prompt = create_universal_analysis_prompt(user_input)
        
        # Add Nvidia-specific instructions to ensure structured output
        nvidia_specific_instructions = """
        
        **NVIDIA-SPECIFIC REQUIREMENTS:**
        - You MUST include 'action_items' as an array of strings in the JSON, even if empty.
        - You MUST include 'detailed_sections' as an array of objects in the JSON, even if empty.
        - If there are any tasks, next steps, or actions mentioned, put them in 'action_items'.
        - If the content has multiple topics or sections, organize them in 'detailed_sections'.
        - Do not omit these fields; include them as empty arrays if not applicable.
        """
        user_prompt += nvidia_specific_instructions
        
        try:
            stream = await self.client.chat.completions.create(
                model="meta/llama-3.1-70b-instruct",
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
                stream=True
            )
            full_response = ""
            async for chunk in stream:
                if chunk.choices[0].delta.content is not None:
                    full_response += chunk.choices[0].delta.content
            
            result = await self.clean_json_response(full_response)

            # Backwards/forwards compatibility: support both new "content_summary"
            # (used by the unified prompt templates) and legacy "meeting_summary".
            meeting_summary = result.get("meeting_summary", {})
            if not meeting_summary:
                content_summary = result.get("content_summary") or {}
                if content_summary:
                    # Map new content_summary -> legacy meeting_summary structure
                    overview = content_summary.get("overview", "")
                    urgent_items = content_summary.get("urgent_items", [])
                    action_items = content_summary.get("action_items", [])
                    detailed_sections = content_summary.get("detailed_sections", [])
                    key_questions = content_summary.get("key_questions", [])

                    # Normalize action_items -> next_steps (array of {action: ...})
                    normalized_next_steps = []
                    for item in action_items:
                        if isinstance(item, str):
                            normalized_next_steps.append({"action": item})
                        elif isinstance(item, dict) and "action" in item:
                            normalized_next_steps.append(item)
                        else:
                            normalized_next_steps.append({"action": str(item)})

                    # Normalize detailed_sections -> summary_sections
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
                    # inject for downstream code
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

            # If model didn't provide a top-level title, ask NVIDIA specifically to generate one
            if not result.get("title"):
                try:
                    title_prompt = create_title_prompt(meeting_summary.get("quick_recap") or user_input)
                    t_resp = await self.client.chat.completions.create(
                        model="meta/llama-3.1-70b-instruct",
                        messages=[
                            {"role": "system", "content": UNIVERSAL_ANALYSIS_SYSTEM_PROMPT},
                            {"role": "user", "content": title_prompt}
                        ],
                        temperature=0.1,
                        top_p=0.7,
                        max_tokens=256,
                        stream=False
                    )
                    title_text = t_resp.choices[0].message.content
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
                "model": "nvidia"
            }
            
            return final_result
            
        except Exception as e:
            logger.error(f"Error processing text with NVIDIA: {e}")
            return {
                "original_input": user_input,
                "title": "Error",
                "meeting_summary": {
                    "quick_recap": f"Failed to process text with NVIDIA: {str(e)}",
                    "urgent_items": [],
                    "next_steps": [],
                    "summary_sections": [],
                    "key_questions": []
                },
                "project": "Unspecified",
                "assignee": "Unassigned",
                "status": "error",
                "model": "nvidia"
            }

    async def summarize_text(self, text: str) -> str:
        """Summarize meeting transcript using NVIDIA API"""
        prompt = f"""
        Summarize this meeting transcript, capturing all key decisions, action items, and next steps in a concise report. Return only the summary text, no additional formatting or metadata:
        {text}
        """
        try:
            stream = await self.client.chat.completions.create(
                model="meta/llama-3.1-70b-instruct",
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
                stream=True
            )
            full_response = ""
            async for chunk in stream:
                if chunk.choices[0].delta.content is not None:
                    full_response += chunk.choices[0].delta.content
            cleaned = re.sub(r'```[\s\S]*?```', '', full_response).strip()
            return cleaned or "No summary generated"
        except Exception as e:
            logger.error(f"Error summarizing text with NVIDIA: {e}")
            return f"Error generating summary: {str(e)}"