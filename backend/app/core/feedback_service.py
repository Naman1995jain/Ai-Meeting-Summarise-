from sqlalchemy.orm import Session
from app.schemas.database.user import User, Feedback
from app.utils.responses import APIResponse, error_messages
from app.schemas.feedback import FeedbackSubmitResponse

def submit_feedback(token: str, comment: str, db: Session) -> FeedbackSubmitResponse:
    """
    Submit feedback for the app by an authenticated user.
    """
    # Decode token to get user_id
    from app.utils.auth import get_user_id_from_token
    user_id = get_user_id_from_token(token)

    # Check if user exists and is active
    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        APIResponse.error(message=error_messages.USER_NOT_FOUND, status_code=404)

    # Validate comment
    if not comment or not comment.strip():
        APIResponse.error(message=error_messages.INVALID_FEEDBACK_COMMENT, status_code=400)

    # Create feedback record
    feedback = Feedback(
        user_id=user.id,
        comment=comment.strip()
    )
    db.add(feedback)
    try:
        db.commit()
        db.refresh(feedback)
    except Exception as e:
        db.rollback()
        APIResponse.error(message=error_messages.DATABASE_ERROR, status_code=500)

    return FeedbackSubmitResponse(feedback_id=str(feedback.id))