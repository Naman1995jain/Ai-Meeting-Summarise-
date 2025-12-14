from fastapi import APIRouter, HTTPException
import logging
from typing import Optional

from pydantic import BaseModel

from app.schemas.model.schemas import LogEntryWithSave, TaskAnalysisResponse

logger = logging.getLogger(__name__)

router = APIRouter()

# Lazily create AIService to avoid heavy import-time construction (and potential side-effects)
_ai_service = None

async def _get_ai_service():
    """Lazily instantiate AIService on first use."""
    global _ai_service
    if _ai_service is None:
        # import here to reduce work at module import time
        from app.core.ai_service import AIService
        _ai_service = AIService()
    return _ai_service


@router.post("/text", response_model=TaskAnalysisResponse)
async def ollama_text(entry: LogEntryWithSave):
    """
    Public endpoint to analyze text using the Ollama model.
    Accepts JSON: { "text": "...", "save_to_file": true }
    Returns the same TaskAnalysisResponse as other AI endpoints.
    """
    try:
        ai_service = await _get_ai_service()
        # Force model to 'ollama'
        result = await ai_service.process_log_text(entry.text, save_to_file=entry.save_to_file, model="ollama")
        # --- Sanitization: ensure meeting_summary.urgent_items is a list of plain strings ---
        try:
            import json
            from pydantic import BaseModel as PydanticModel
            # Convert to a mutable dict representation if possible
            if hasattr(result, "dict"):
                result_dict = result.dict()
            else:
                result_dict = result if isinstance(result, dict) else None

            if isinstance(result_dict, dict):
                ms = result_dict.get("meeting_summary")
                if isinstance(ms, dict):
                    urgent = ms.get("urgent_items", [])
                    if isinstance(urgent, list):
                        new_urgent = []
                        for item in urgent:
                            if isinstance(item, str):
                                new_urgent.append(item)
                            elif isinstance(item, dict):
                                # Prefer 'action' text if present, append status if available
                                action = item.get("action") or item.get("task") or None
                                status = item.get("status")
                                if action and isinstance(action, str):
                                    s = action
                                    if status:
                                        s = f"{s} - {status}"
                                else:
                                    # Fallback: serialize the dict to a compact string
                                    s = json.dumps(item, ensure_ascii=False)
                                new_urgent.append(s)
                            else:
                                # Other types -> stringify
                                new_urgent.append(str(item))

                        # assign sanitized list back
                        ms["urgent_items"] = new_urgent
                        result_dict["meeting_summary"] = ms
                        # attempt to parse into expected response model to ensure validation
                        from app.schemas.model.schemas import TaskAnalysisResponse
                        try:
                            return TaskAnalysisResponse.parse_obj(result_dict)
                        except Exception:
                            # If parsing fails, fall through and return original result so FastAPI will still validate
                            logger.debug("Sanitizer: failed to parse sanitized dict into TaskAnalysisResponse; falling back to original result")
        except Exception as e:
            logger.warning(f"Ollama text sanitization failed: {e}")

        return result
    except ValueError as e:
        logger.error(f"Ollama text endpoint error: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error in Ollama text endpoint: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to process text with Ollama")


# --- New lightweight user-facing endpoint -------------------------------------------------
class OllamaQueryRequest(BaseModel):
    prompt: str
    model: Optional[str] = None
    temperature: Optional[float] = 0.2
    top_p: Optional[float] = 0.7
    num_predict: Optional[int] = 1024


@router.post("/query")
async def ollama_query(req: OllamaQueryRequest):
    """
    Lightweight endpoint that forwards a freeform prompt to an Ollama model and returns the raw response.

    Request JSON: { "prompt": "...", "model": "optional-model-name" }

    This endpoint imports the `ollama` client at request time and calls the configured Ollama API
    endpoint (see `app.config.Settings.OLLAMA_API_ENDPOINT`). If the `ollama` python package is not
    installed or Ollama is not reachable, a 503 response is returned with a helpful message.
    """
    try:
        # Local import to avoid hard dependency at module import time
        import ollama
    except Exception as e:
        logger.error(f"Ollama client import failed: {e}")
        raise HTTPException(status_code=503, detail="Ollama client not available. Install `ollama` Python package or disable Ollama routes.")

    # Import settings lazily
    from app.config import Settings
    settings = Settings()

    model_name = req.model or settings.OLLAMA_MODEL

    try:
        client = ollama.AsyncClient(host=settings.OLLAMA_API_ENDPOINT)

        # Call Ollama chat API with a simple user message
        response = await client.chat(
            model=model_name,
            messages=[{"role": "user", "content": req.prompt}],
            options={
                "temperature": req.temperature,
                "top_p": req.top_p,
                "num_predict": req.num_predict,
            }
        )

        # Extract content
        content = response.get("message", {}).get("content")
        return {"model": model_name, "response": content}

    except Exception as e:
        # Convert to helpful 503 so callers know it's an upstream availability issue
        logger.error(f"Ollama query failed: {e}")
        raise HTTPException(status_code=503, detail=f"Failed to contact Ollama: {str(e)}")

