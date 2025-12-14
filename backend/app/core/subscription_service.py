import logging
import stripe
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.schemas.database.user import User, SubscriptionLimits, DailyTaskCount
from app.config import settings
from app.utils.responses import APIResponse, error_messages
from typing import Dict, Any, Optional

# Configure Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY

# Product ID for subscription
SUBSCRIPTION_PRODUCT_ID = "prod_TQAxH2Aqz30Aqc"
YEARLY_SUBSCRIPTION_PRODUCT_ID = "prod_TQB0rdW7OeQhTi"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class SubscriptionService:
    """Handles subscription-related operations"""
    
    @staticmethod
    def get_daily_task_limit(db: Session) -> int:
        """Get the current daily task limit from database"""
        try:
            limit_record = db.query(SubscriptionLimits).filter(
                SubscriptionLimits.limit_type == "daily_task_limit"
            ).first()
            
            if limit_record:
                return limit_record.limit_value
            else:
                # Create default limit if it doesn't exist
                default_limit = SubscriptionLimits(
                    limit_type="daily_task_limit",
                    limit_value=10,
                    description="Default daily task creation limit for non-subscribers"
                )
                db.add(default_limit)
                db.commit()
                return 10
        except Exception as e:
            logger.error(f"Error getting daily task limit: {e}")
            return 10  # Fallback to default
    
    @staticmethod
    def get_user_daily_task_count(user_id: str, date: datetime, db: Session) -> int:
        """Get the user's task count for a specific date"""
        try:
            # Get start of day for the date
            start_of_day = date.replace(hour=0, minute=0, second=0, microsecond=0)
            
            count_record = db.query(DailyTaskCount).filter(
                DailyTaskCount.user_id == user_id,
                DailyTaskCount.task_date == start_of_day
            ).first()
            
            return count_record.task_count if count_record else 0
        except Exception as e:
            logger.error(f"Error getting user daily task count: {e}")
            return 0
    
    @staticmethod
    def increment_user_daily_task_count(user_id: str, db: Session) -> bool:
        """Increment the user's daily task count"""
        try:
            today = datetime.now(timezone.utc)
            start_of_day = today.replace(hour=0, minute=0, second=0, microsecond=0)
            
            count_record = db.query(DailyTaskCount).filter(
                DailyTaskCount.user_id == user_id,
                DailyTaskCount.task_date == start_of_day
            ).first()
            
            if count_record:
                count_record.task_count += 1
                count_record.updated_at = datetime.now(timezone.utc)
            else:
                count_record = DailyTaskCount(
                    user_id=user_id,
                    task_date=start_of_day,
                    task_count=1
                )
                db.add(count_record)
            
            db.commit()
            logger.info(f"Incremented task count for user {user_id} to {count_record.task_count}")
            return True
        except Exception as e:
            logger.error(f"Error incrementing user daily task count: {e}")
            db.rollback()
            return False
    
    @staticmethod
    def check_user_subscription_status(user: User) -> bool:
        """Check if user has an active subscription (monthly or yearly)"""
        if not user.is_subscribed:
            return False
        
        now = datetime.now(timezone.utc)
        
        # Check monthly subscription
        if user.subscription_end_date is not None:
            end_date = user.subscription_end_date
            if end_date.tzinfo is None:
                end_date = end_date.replace(tzinfo=timezone.utc)
            if end_date > now:
                return True
        
        # Check yearly subscription
        if user.year_subscription_end_date is not None:
            year_end_date = user.year_subscription_end_date
            if year_end_date.tzinfo is None:
                year_end_date = year_end_date.replace(tzinfo=timezone.utc)
            if year_end_date > now:
                return True
        
        return False
    
    @staticmethod
    def can_user_create_task(user: User, db: Session) -> Dict[str, Any]:
        """Check if user can create a task based on subscription and daily limits"""
        try:
            # Check if user has active subscription
            has_active_subscription = SubscriptionService.check_user_subscription_status(user)
            
            if has_active_subscription:
                return {
                    "can_create": True,
                    "reason": "active_subscription",
                    "current_count": 0,
                    "daily_limit": None,
                    "subscription_link": None
                }
            
            # Check daily task limit for non-subscribers
            daily_limit = SubscriptionService.get_daily_task_limit(db)
            today = datetime.now(timezone.utc)
            current_count = SubscriptionService.get_user_daily_task_count(user.id, today, db)
            
            if current_count >= daily_limit:
                return {
                    "can_create": False,
                    "reason": "daily_limit_reached",
                    "current_count": current_count,
                    "daily_limit": daily_limit,
                    "subscription_link": settings.SUBSCRIPTION_PAYMENT_LINK
                }
            
            return {
                "can_create": True,
                "reason": "within_limit",
                "current_count": current_count,
                "daily_limit": daily_limit,
                "subscription_link": None
            }
            
        except Exception as e:
            logger.error(f"Error checking if user can create task: {e}")
            return {
                "can_create": False,
                "reason": "error",
                "current_count": 0,
                "daily_limit": 10,
                "subscription_link": settings.SUBSCRIPTION_PAYMENT_LINK
            }
    
    @staticmethod
    def update_user_subscription(user_id: str, stripe_customer_id: str, db: Session) -> bool:
        """Update user subscription status after successful payment (monthly plan)"""
        try:
            user = db.query(User).filter(User.id == user_id).first()
            if not user:
                logger.error(f"User {user_id} not found")
                return False
            
            # Set subscription for 1 month from now
            now = datetime.now(timezone.utc)
            subscription_end = now + timedelta(days=30)
            
            user.is_subscribed = True
            user.subscription_start_date = now
            user.subscription_end_date = subscription_end
            user.stripe_customer_id = stripe_customer_id
            user.updated_at = now
            
            db.commit()
            logger.info(f"Updated subscription for user {user_id} until {subscription_end}")
            return True
            
        except Exception as e:
            logger.error(f"Error updating user subscription: {e}")
            db.rollback()
            return False
    
    @staticmethod
    def update_user_yearly_subscription(user_id: str, year_stripe_customer_id: str, db: Session) -> bool:
        """Update user yearly subscription status after successful payment"""
        try:
            user = db.query(User).filter(User.id == user_id).first()
            if not user:
                logger.error(f"User {user_id} not found")
                return False
            
            # Set subscription for 1 year (365 days) from now
            now = datetime.now(timezone.utc)
            subscription_end = now + timedelta(days=365)
            
            user.is_subscribed = True
            user.year_subscription_start_date = now
            user.year_subscription_end_date = subscription_end
            user.year_stripe_customer_id = year_stripe_customer_id
            user.updated_at = now
            
            db.commit()
            logger.info(f"Updated yearly subscription for user {user_id} until {subscription_end}")
            return True
            
        except Exception as e:
            logger.error(f"Error updating user yearly subscription: {e}")
            db.rollback()
            return False
    
    @staticmethod
    def get_subscription_status(user: User) -> Dict[str, Any]:
        """Get detailed subscription status for a user (including both monthly and yearly)"""
        try:
            has_active_subscription = SubscriptionService.check_user_subscription_status(user)
            
            result = {
                "is_subscribed": has_active_subscription,
                "subscription_start_date": user.subscription_start_date.isoformat() if user.subscription_start_date else None,
                "subscription_end_date": user.subscription_end_date.isoformat() if user.subscription_end_date else None,
                "stripe_customer_id": user.stripe_customer_id,
                "year_subscription_start_date": user.year_subscription_start_date.isoformat() if user.year_subscription_start_date else None,
                "year_subscription_end_date": user.year_subscription_end_date.isoformat() if user.year_subscription_end_date else None,
                "year_stripe_customer_id": user.year_stripe_customer_id
            }
            
            if not has_active_subscription:
                # Check if any subscription has expired
                now = datetime.now(timezone.utc)
                if (user.subscription_end_date and user.subscription_end_date <= now) or \
                   (user.year_subscription_end_date and user.year_subscription_end_date <= now):
                    result["subscription_status"] = "expired"
                else:
                    result["subscription_status"] = "inactive"
            elif has_active_subscription:
                result["subscription_status"] = "active"
            else:
                result["subscription_status"] = "none"
            
            return result
            
        except Exception as e:
            logger.error(f"Error getting subscription status: {e}")
            return {
                "is_subscribed": False,
                "subscription_status": "error",
                "subscription_start_date": None,
                "subscription_end_date": None,
                "stripe_customer_id": None,
                "year_subscription_start_date": None,
                "year_subscription_end_date": None,
                "year_stripe_customer_id": None
            }
    
    @staticmethod
    def handle_stripe_webhook(payload: str, sig_header: str) -> Dict[str, Any]:
        """Handle Stripe webhook events"""
        try:
            event = stripe.Webhook.construct_event(
                payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
            )
            
            logger.info(f"Received Stripe webhook event: {event['type']}")
            
            if event['type'] == 'checkout.session.completed':
                session = event['data']['object']
                customer_id = session.get('customer')
                customer_email = session.get('customer_details', {}).get('email')
                
                # Verify the product matches our subscription product
                line_items = stripe.checkout.Session.list_line_items(session.get('id'))
                product_id = None
                if line_items.data:
                    product_id = line_items.data[0].price.product
                
                if product_id != SUBSCRIPTION_PRODUCT_ID:
                    logger.warning(f"Product ID mismatch. Expected {SUBSCRIPTION_PRODUCT_ID}, got {product_id}")
                    return {
                        "success": False,
                        "error": "Invalid product subscription"
                    }
                
                if customer_email:
                    # Find user by email and update subscription
                    # This would need database access, so we'll return the data
                    # for the calling function to handle
                    return {
                        "success": True,
                        "event_type": "subscription_created",
                        "customer_id": customer_id,
                        "customer_email": customer_email,
                        "session_id": session.get('id')
                    }
            
            elif event['type'] == 'customer.subscription.deleted':
                subscription = event['data']['object']
                customer_id = subscription.get('customer')
                
                return {
                    "success": True,
                    "event_type": "subscription_cancelled",
                    "customer_id": customer_id
                }
            
            return {"success": True, "message": "Event processed"}
            
        except ValueError as e:
            logger.error(f"Invalid payload in webhook: {e}")
            return {"success": False, "error": "Invalid payload"}
        except stripe.error.SignatureVerificationError as e:
            logger.error(f"Invalid signature in webhook: {e}")
            return {"success": False, "error": "Invalid signature"}
        except Exception as e:
            logger.error(f"Error handling webhook: {e}")
            return {"success": False, "error": str(e)}