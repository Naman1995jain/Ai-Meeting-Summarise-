import logging
import spacy
from app.config import Settings
from app.core.prompts import validate_content

logger = logging.getLogger(__name__)

class SpacyService:
    """Handles interactions with a spaCy NER model for work log analysis"""

    def __init__(self):
        self.settings = Settings()
        try:
            # Load the trained spaCy model
            self.nlp = spacy.load(self.settings.MODEL_DIR / "work_log_ner_model")
            logger.info("spaCy model loaded successfully")
        except Exception as e:
            logger.error(f"Error loading spaCy model: {e}")
            raise

    async def process_log_text(self, user_input, save_to_file=True):
        """Process and analyze work log text using spaCy NER with new schema"""
        
        # Validate transcript
        is_valid, error_message = validate_content(user_input)
        if not is_valid:
            # Raise an exception instead of returning a valid-looking response
            raise ValueError(error_message)
        
        try:
            # Process text with spaCy
            doc = self.nlp(user_input)
            
            # Extract entities
            extracted = {
                "assignee": "Unassigned",
                "project": "Unspecified",
                "tasks": []
            }

            # Extract NER entities
            for ent in doc.ents:
                key = ent.label_.lower()
                if key == "assignee":
                    val = ent.text
                    # Normalize assignee
                    if val.lower() in ["i", "me", "myself"]:
                        val = "self"
                    extracted["assignee"] = val
                elif key == "project":
                    extracted["project"] = ent.text
                elif key == "tasks":
                    extracted["tasks"].append(ent.text)

            # Generate title (first sentence or first 10 words)
            first_sentence = user_input.split(".")[0].strip() if "." in user_input else user_input
            title_words = first_sentence.split()[:10]
            title = " ".join(title_words) + ("..." if len(title_words) > 10 else "")

            # Generate summary (truncate to 100 words)
            summary_words = user_input.split()[:100]
            summary = " ".join(summary_words)
            if len(summary_words) > 100:
                summary += "..."

            # Convert to new schema structure
            # Note: spaCy provides basic extraction, not as detailed as LLM services
            next_steps = []
            if extracted["tasks"]:
                for task in extracted["tasks"]:
                    next_steps.append({"action": f"{extracted['assignee']} will {task}."})

            result = {
                "original_input": user_input,
                "title": title,
                "meeting_summary": {
                    "quick_recap": summary or "No summary available.",
                    "urgent_items": [],  # spaCy cannot determine urgency
                    "next_steps": next_steps,
                    "summary_sections": [
                        {
                            "section_title": "Work Log Summary",
                            "status": "In Progress",
                            "content": summary or user_input
                        }
                    ],
                    "key_questions": []
                },
                # Include original extraction details so callers can persist full output
                "original_output": extracted,
                "project": extracted["project"],
                "assignee": extracted["assignee"],
                "status": "In Progress",
                "model": "spacy"
            }

            return result

        except Exception as e:
            logger.error(f"Error processing text with spaCy: {e}")
            return {
                "original_input": user_input,
                "title": "Error",
                "meeting_summary": {
                    "quick_recap": f"Failed to process text with spaCy: {str(e)}",
                    "urgent_items": [],
                    "next_steps": [],
                    "summary_sections": [],
                    "key_questions": []
                },
                "project": "Unspecified",
                "assignee": "Unassigned",
                "status": "error",
                "model": "spacy"
            }