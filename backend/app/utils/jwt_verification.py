from fastapi import HTTPException, Security, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.schemas.database.user import User
from app.utils.auth import get_user_id_from_token
from app.utils.responses import error_messages
from app.core.database import get_db

security = HTTPBearer()

def verify_jwt_user(credentials: HTTPAuthorizationCredentials, db: Session) -> User:
    """
    Verifies JWT token and returns the authenticated User object.
    """
    token = credentials.credentials
    user_id = get_user_id_from_token(token)  # Raises APIResponse.error(401) on invalid token

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=404, detail=error_messages.USER_NOT_FOUND)

    return user

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> dict:
    """
    Dependency function to get the current authenticated user.
    Returns a dict with user_id and email.
    """
    user = verify_jwt_user(credentials, db)
    return {
        "user_id": str(user.id),
        "email": user.email
    }