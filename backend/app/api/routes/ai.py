from fastapi import APIRouter, Depends, HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.ai_service import AIService
from app.schemas.model.schemas import TaskAnalysisResponse, LogEntryWithSave
from app.utils.jwt_verification import verify_jwt_user, security
import logging

# Set up logging
logger = logging.getLogger(__name__)

# Initialize AI Service
ai_service = AIService()

# Initialize router
router = APIRouter(prefix="", tags=["ai"])

@router.post("/{model}/analyze/text", response_model=TaskAnalysisResponse)
async def analyze_text_log(
    model: str,
    entry: LogEntryWithSave,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Analyze text using the specified AI model (requires JWT authentication).
    """
    logger.info(f"Analyzing text with model: {model}")
    
    # Verify token and user
    user = verify_jwt_user(credentials, db)
    logger.info(f"Authenticated user_id: {user.id}")

    # Check model validity
    if model not in ai_service.get_available_models():
        logger.warning(f"[{model.upper()}] Invalid model requested by user_id={user.id}")
        raise HTTPException(status_code=404, detail="Model not found")

    try:
        result = await ai_service.process_log_text(
            entry.text,
            save_to_file=entry.save_to_file,
            model=model
        )
        logger.info(f"Text analysis successful for model: {model}, user_id: {user.id}")
        return result
    except ValueError as e:
        # Validation errors (e.g., insufficient input) should return HTTP 400
        logger.warning(f"[{model.upper()}] Validation error for user_id={user.id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"[{model.upper()}] Error in analyze_text_log for user_id={user.id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error processing text: {str(e)}")