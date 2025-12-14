import json
import logging
import re
import asyncio
from google import genai
from app.config import Settings
from app.core.prompts import (
    UNIVERSAL_ANALYSIS_SYSTEM_PROMPT,
    create_universal_analysis_prompt,
    create_title_prompt,
    validate_content
)

logger = logging.getLogger(__name__)

class Gemini25ProService:
    """Handles interactions with Gemini 2.5 Pro AI model"""

    def __init__(self):
        self.settings = Settings()
        try:
            self.client = genai.Client(api_key=self.settings.GEMINI_API_KEY)
            logger.info("Gemini 2.5 Pro client initialized successfully")
        except Exception as e:
            logger.error(f"Error initializing Gemini 2.5 Pro client: {e}")
            raise

    def clean_json_response(self, response_text):
        """Remove markdown code fences and extract only the JSON part"""
        cleaned = re.sub(r'```(json|javascript)?\s*', '', response_text)
        cleaned = re.sub(r'\s*```\s*$', '', cleaned)
        cleaned = cleaned.strip()
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            json_pattern = r'(\{[\s\S]*\})'
            match = re.search(json_pattern, cleaned)
            if match:
                try:
                    return json.loads(match.group(1))
                except json.JSONDecodeError:
                    raise ValueError("Could not extract valid JSON from response")
            else:
                raise ValueError("No JSON object found in response")

    async def process_log_text(self, user_input, save_to_file=True):
        """Process and analyze work log text using Gemini 2.5 Pro with new task structure"""
        
        # Validate transcript
        is_valid, error_message = validate_content(user_input)
        if not is_valid:
            # Raise an exception instead of returning a valid-looking response
            raise ValueError(error_message)
        
        # Create the comprehensive prompt using centralized prompt template
        full_prompt = f"""{UNIVERSAL_ANALYSIS_SYSTEM_PROMPT}

{create_universal_analysis_prompt(user_input)}"""
        
        try:
            # Run synchronous Gemini API call in a thread to avoid blocking
            def generate_content():
                return self.client.models.generate_content(
                    model=self.settings.GEMINI_2_5_PRO_MODEL,
                    contents=full_prompt
                )
            response = await asyncio.to_thread(generate_content)

            raw_json = self.clean_json_response(response.text)
            
            # The new structure uses "content_summary" instead of "meeting_summary"
            content_summary = raw_json.get("content_summary", {})
            
            # Extract fields from content_summary
            overview = content_summary.get("overview", "")
            urgent_items = content_summary.get("urgent_items", [])
            action_items = content_summary.get("action_items", [])
            detailed_sections = content_summary.get("detailed_sections", [])
            key_questions = content_summary.get("key_questions", [])
            
            # Normalize action_items to ensure it's an array of objects with "action" field
            normalized_action_items = []
            if action_items and isinstance(action_items, list):
                for item in action_items:
                    if isinstance(item, str):
                        normalized_action_items.append({"action": item})
                    elif isinstance(item, dict) and "action" in item:
                        normalized_action_items.append(item)
                    else:
                        normalized_action_items.append({"action": str(item)})
            
            # Normalize detailed_sections - convert to old summary_sections format
            normalized_sections = []
            if detailed_sections and isinstance(detailed_sections, list):
                for idx, sec in enumerate(detailed_sections):
                    if isinstance(sec, dict):
                        section_title = sec.get("section_title", f"Section {idx+1}")
                        priority = sec.get("priority", "Medium")
                        details = sec.get("details", [])
                        
                        # Convert details array to a single content string
                        if isinstance(details, list):
                            content = "\n".join([f"• {d}" for d in details if d])
                        else:
                            content = str(details)
                        
                        normalized_sections.append({
                            "section_title": section_title,
                            "status": priority,  # Map priority to status for backward compatibility
                            "content": content
                        })
            
            # Build meeting_summary in the old format for backward compatibility
            meeting_summary = {
                "quick_recap": overview,
                "urgent_items": urgent_items if isinstance(urgent_items, list) else [],
                "next_steps": normalized_action_items,
                "summary_sections": normalized_sections,
                "key_questions": key_questions if isinstance(key_questions, list) else []
            }
            
            # Extract title
            title = raw_json.get("title", overview[:100] if overview else "")

            # If model didn't provide a top-level title, ask Gemini 2.5 Pro specifically to generate one
            if not title or len(title.strip()) == 0:
                try:
                    title_prompt = create_title_prompt(overview or user_input)

                    def gen_title():
                        return self.client.models.generate_content(
                            model=self.settings.GEMINI_2_5_PRO_MODEL,
                            contents=title_prompt
                        )

                    title_resp = await asyncio.to_thread(gen_title)
                    title_text = getattr(title_resp, 'text', '') or str(title_resp)
                    title_candidate = title_text.splitlines()[0].strip().strip('"').strip("'")
                    words = title_candidate.split()
                    if len(words) > 35:
                        title_candidate = " ".join(words[:35])
                    title = title_candidate or title
                    try:
                        raw_json["title"] = title
                    except Exception:
                        pass
                except Exception:
                    pass
            
            # Prepare the final structured response
            result = {
                "original_input": user_input,
                "title": title,
                "meeting_summary": meeting_summary,
                # Include raw parsed JSON from the model so callers can persist full output
                "original_output": raw_json,
                "project": raw_json.get("project", "Unspecified"),
                "assignee": raw_json.get("assignee", "Unassigned"),
                "status": raw_json.get("status", "In Progress"),
                "model": "gemini-2-5-pro"
            }

            return result
        except Exception as e:
            logger.error(f"Error processing text with Gemini 2.5 Pro: {e}")
            return {
                "original_input": user_input,
                "title": "Error",
                "meeting_summary": {
                    "quick_recap": f"Failed to process text with Gemini 2.5 Pro: {str(e)}",
                    "urgent_items": [],
                    "next_steps": [],
                    "summary_sections": [],
                    "key_questions": []
                },
                "project": "Unspecified",
                "assignee": "Unassigned",
                "status": "error",
                "model": "gemini-2-5-pro"
            }
