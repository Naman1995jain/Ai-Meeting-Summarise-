from fastapi import APIRouter, Depends, Security, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.subscription_service import SubscriptionService
from app.schemas.database.user import User
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
import logging
from typing import Dict, Any
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/test", tags=["test"])

class TestSubscriptionRequest(BaseModel):
    email: str
    stripe_customer_id: str = "test_customer_123"
    duration_days: int = 30

class TestSubscriptionResponse(BaseModel):
    success: bool
    message: str
    user_id: str
    subscription_end_date: str

@router.post("/activate-subscription", response_model=Dict[str, Any])
async def test_activate_subscription(
    request: TestSubscriptionRequest,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    TEST ENDPOINT: Manually activate subscription for a user (for local development).
    This simulates what would happen when a Stripe webhook is received.
    """
    logger.info(f"TEST: Activating subscription for email: {request.email}")
    
    try:
        # Find user by email
        user = db.query(User).filter(User.email == request.email).first()
        if not user:
            return APIResponse.error(f"User with email {request.email} not found", 404)
        
        # Activate subscription
        now = datetime.now(timezone.utc)
        subscription_end = now + timedelta(days=request.duration_days)
        
        user.is_subscribed = True
        user.subscription_start_date = now
        user.subscription_end_date = subscription_end
        user.stripe_customer_id = request.stripe_customer_id
        user.updated_at = now
        
        db.commit()
        
        logger.info(f"TEST: Activated subscription for user {user.id} until {subscription_end}")
        
        return APIResponse.success(
            data={
                "user_id": user.id,
                "email": user.email,
                "subscription_start_date": now.isoformat(),
                "subscription_end_date": subscription_end.isoformat(),
                "stripe_customer_id": request.stripe_customer_id
            },
            message=f"Subscription activated for {request.duration_days} days"
        )
        
    except Exception as e:
        logger.error(f"TEST: Error activating subscription: {e}", exc_info=True)
        db.rollback()
        return APIResponse.error("Failed to activate subscription", 500)

@router.post("/deactivate-subscription", response_model=Dict[str, Any])
async def test_deactivate_subscription(
    email: str,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    TEST ENDPOINT: Manually deactivate subscription for a user (for testing).
    """
    logger.info(f"TEST: Deactivating subscription for email: {email}")
    
    try:
        # Find user by email
        user = db.query(User).filter(User.email == email).first()
        if not user:
            return APIResponse.error(f"User with email {email} not found", 404)
        
        # Deactivate subscription
        user.is_subscribed = False
        user.updated_at = datetime.now(timezone.utc)
        
        db.commit()
        
        logger.info(f"TEST: Deactivated subscription for user {user.id}")
        
        return APIResponse.success(
            data={
                "user_id": user.id,
                "email": user.email,
                "subscription_status": "deactivated"
            },
            message="Subscription deactivated"
        )
        
    except Exception as e:
        logger.error(f"TEST: Error deactivating subscription: {e}", exc_info=True)
        db.rollback()
        return APIResponse.error("Failed to deactivate subscription", 500)

@router.get("/subscription-status/{email}", response_model=Dict[str, Any])
async def test_get_subscription_status(
    email: str,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    TEST ENDPOINT: Get subscription status for a user by email.
    """
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            return APIResponse.error(f"User with email {email} not found", 404)
        
        subscription_status = SubscriptionService.get_subscription_status(user)
        
        return APIResponse.success(
            data={
                "user_id": user.id,
                "email": user.email,
                **subscription_status
            },
            message="Subscription status retrieved"
        )
        
    except Exception as e:
        logger.error(f"Error getting subscription status: {e}", exc_info=True)
        return APIResponse.error("Failed to get subscription status", 500)

@router.post("/reset-daily-count", response_model=Dict[str, Any])
async def test_reset_daily_count(
    email: str,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    TEST ENDPOINT: Reset daily task count for a user (for testing limits).
    """
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            return APIResponse.error(f"User with email {email} not found", 404)
        
        # Delete all daily task count records for this user
        from app.schemas.database.user import DailyTaskCount
        db.query(DailyTaskCount).filter(DailyTaskCount.user_id == user.id).delete()
        db.commit()
        
        logger.info(f"TEST: Reset daily task count for user {user.id}")
        
        return APIResponse.success(
            data={"user_id": user.id, "email": user.email},
            message="Daily task count reset"
        )
        
    except Exception as e:
        logger.error(f"Error resetting daily count: {e}", exc_info=True)
        db.rollback()
        return APIResponse.error("Failed to reset daily count", 500)

@router.get("/users", response_model=Dict[str, Any])
async def test_list_users(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    TEST ENDPOINT: List all users with their subscription status.
    """
    try:
        users = db.query(User).all()
        
        user_list = []
        for user in users:
            subscription_status = SubscriptionService.get_subscription_status(user)
            user_list.append({
                "id": user.id,
                "email": user.email,
                "created_at": user.created_at.isoformat() if user.created_at else None,
                **subscription_status
            })
        
        return APIResponse.success(
            data={"users": user_list, "total": len(user_list)},
            message=f"Found {len(user_list)} users"
        )
        
    except Exception as e:
        logger.error(f"Error listing users: {e}", exc_info=True)
        return APIResponse.error("Failed to list users", 500)