import logging
from app.core.nvidia_service import NvidiaService
from app.core.gemini_service import GeminiService
from app.core.gemini_2_5_pro_service import Gemini25ProService
from app.core.spacy_service import SpacyService
from app.core.grok_service import GrokService
from app.core.ollama_service import OllamaService
logger = logging.getLogger(__name__)

class AIService:
    """Manages interactions with different AI models"""
    
    def __init__(self):
        self.model_services = {
            "nvidia": NvidiaService(),
            "gemini": GeminiService(),
            "gemini-2-5-pro": Gemini25ProService(),
            "spacy": SpacyService(),
            "groq": GrokService(),
            "ollama": OllamaService(),
        }

    def get_available_models(self):
        """Return a list of available model names"""
        return list(self.model_services.keys())

    async def process_log_text(self, text: str, save_to_file: bool = False, model: str = "gemini") -> dict:
        """Process text using the specified model with new task schema"""
        try:
            service = self.model_services.get(model.lower())
            if not service:
                raise ValueError(f"Unsupported model: {model}")
            return await service.process_log_text(text, save_to_file)
        except ValueError as ve:
            # Let validation errors propagate to the route handler
            # so they can be returned as HTTP 400
            raise ve
        except Exception as e:
            logger.error(f"Error processing text with {model}: {e}")
            return {
                "original_input": text,
                "title": "Error",
                "meeting_summary": {
                    "quick_recap": f"Failed to process text: {str(e)}",
                    "urgent_items": [],
                    "next_steps": [],
                    "summary_sections": [],
                    "key_questions": []
                },
                "project": "Unspecified",
                "assignee": "Unassigned",
                "status": "error",
                "model": model
            }