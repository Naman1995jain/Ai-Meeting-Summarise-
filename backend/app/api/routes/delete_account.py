from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.delete_account_service import delete_user_account
from app.utils.responses import APIResponse
from app.utils.auth import get_user_id_from_token
from pydantic import BaseModel, Field
from typing import Optional
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/account", tags=["account"])

class DeleteAccountRequest(BaseModel):
    delete_reason: Optional[str] = Field(None, description="Reason for deleting the account")

class DeleteAccountResponse(BaseModel):
    message: str
    email: str
    deleted_at: Optional[str]

@router.delete("/delete", response_model=dict)
async def delete_account(
    request: DeleteAccountRequest,
    authorization: str = Header(...),
    db: Session = Depends(get_db)
):
    """
    Delete user account endpoint.
    
    This endpoint:
    1. Verifies the user's JWT token
    2. Copies all user data to deleted_accounts table with the deletion reason
    3. Deletes the user from the users table (cascade deletes related data)
    
    Args:
        request: Contains the optional delete_reason
        authorization: Bearer token in header
        db: Database session
    
    Returns:
        Success message with deletion details
    """
    try:
        # Extract and verify JWT token
        if not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="Invalid authorization header")
        
        token = authorization.replace("Bearer ", "")
        
        # Decode JWT to get user_id
        try:
            user_id = get_user_id_from_token(token)
            
            if not user_id:
                raise HTTPException(status_code=401, detail="Invalid token: user_id not found")
                
        except Exception as e:
            logger.error(f"Token verification failed: {str(e)}")
            raise HTTPException(status_code=401, detail="Invalid or expired token")
        
        # Get delete reason or set default
        delete_reason = request.delete_reason or "No reason provided"
        
        # Delete the user account
        result = delete_user_account(user_id, delete_reason, db)
        
        logger.info(f"Account deleted successfully for user_id: {user_id}")
        
        return APIResponse.success(
            data=result,
            message="Your account has been permanently deleted"
        )
        
    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(f"Error in delete_account endpoint: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="An error occurred while deleting your account"
        )
