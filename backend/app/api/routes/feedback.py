from fastapi import APIRouter, Depends, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.feedback import FeedbackSubmitRequest, FeedbackSubmitResponse
from app.utils.responses import APIResponse, error_messages
from app.core.feedback_service import submit_feedback

router = APIRouter(prefix="/v1/feedback", tags=["feedback"])
security = HTTPBearer()

@router.post("/submit")
async def submit_feedback_endpoint(
    request: FeedbackSubmitRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    try:
        token = credentials.credentials
        response = submit_feedback(token, request.comment, db)
        return APIResponse.success(
            data=response.dict(),
            message="Feedback submitted successfully"
        )
    except Exception as e:
        APIResponse.error(message=error_messages.FEEDBACK_SUBMISSION_FAILED, status_code=500)