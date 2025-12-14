"""
Delete Account Service
Handles the deletion of user accounts by copying data to deleted_accounts table
and then removing from the users table
"""
import logging
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.schemas.database.user import User
from app.schemas.database.deleted_account import DeletedAccount
from app.utils.responses import APIResponse, error_messages
from fastapi import HTTPException

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def delete_user_account(user_id: str, delete_reason: str, db: Session) -> dict:
    """
    Delete a user account by:
    1. Finding the user in the users table
    2. Copying all user data to deleted_accounts table with the deletion reason
    3. Deleting the user from the users table (cascade delete will handle related data)
    
    Args:
        user_id: The ID of the user to delete
        delete_reason: The reason for deletion (from predefined options or custom text)
        db: Database session
    
    Returns:
        dict: Success message
    
    Raises:
        HTTPException: If user not found or deletion fails
    """
    logger.info(f"Attempting to delete account for user_id: {user_id}")
    
    try:
        # Find the user
        user = db.query(User).filter(User.id == user_id).first()
        
        if not user:
            logger.warning(f"User not found: {user_id}")
            raise HTTPException(status_code=404, detail="User not found")
        
        # Create a record in deleted_accounts table with all user data
        deleted_account = DeletedAccount(
            user_id=user.id,
            email=user.email,
            user_created_at=user.created_at,
            user_updated_at=user.updated_at,
            is_subscribed=user.is_subscribed,
            subscription_start_date=user.subscription_start_date,
            subscription_end_date=user.subscription_end_date,
            stripe_customer_id=user.stripe_customer_id,
            delete_reason=delete_reason
        )
        
        db.add(deleted_account)
        db.flush()  # Flush to ensure deleted_account is added before deleting user
        
        logger.info(f"User data copied to deleted_accounts table for user: {user.email}")
        
        # Delete the user (cascade will delete related OTPs, tasks, feedback, etc.)
        db.delete(user)
        db.commit()
        
        logger.info(f"Successfully deleted user account: {user.email}")
        
        return {
            "message": "Account deleted successfully",
            "email": user.email,
            "deleted_at": deleted_account.deleted_at.isoformat() if deleted_account.deleted_at else None
        }
        
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error deleting user account: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500, 
            detail=f"Failed to delete account: {str(e)}"
        )

def get_deleted_accounts(db: Session, limit: int = 100, offset: int = 0):
    """
    Retrieve deleted accounts (admin function)
    
    Args:
        db: Database session
        limit: Number of records to return
        offset: Number of records to skip
    
    Returns:
        list: List of deleted accounts
    """
    try:
        deleted_accounts = db.query(DeletedAccount).order_by(
            DeletedAccount.deleted_at.desc()
        ).limit(limit).offset(offset).all()
        
        return deleted_accounts
    except Exception as e:
        logger.error(f"Error retrieving deleted accounts: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve deleted accounts"
        )
