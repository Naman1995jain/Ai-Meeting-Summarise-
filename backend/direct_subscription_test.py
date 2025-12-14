#!/usr/bin/env python3
"""
Direct Database Subscription Test

This script demonstrates how to directly activate/deactivate subscriptions
in the database for local testing.
"""

import sys
import os

# Add the backend directory to Python path
sys.path.append('/Users/quriousclick/Documents/Gitlab Projects/AI Summarizer/backend')

from sqlalchemy.orm import Session
from app.core.database import SessionLocal, engine
from app.core.subscription_service import SubscriptionService
from app.schemas.database.user import User, DailyTaskCount
from datetime import datetime, timezone, timedelta
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def get_db_session():
    """Get database session"""
    return SessionLocal()

def find_user_by_email(email: str, db: Session):
    """Find user by email"""
    return db.query(User).filter(User.email == email).first()

def activate_subscription_direct(email: str, days: int = 30):
    """Directly activate subscription in database"""
    db = get_db_session()
    try:
        user = find_user_by_email(email, db)
        if not user:
            print(f"❌ User {email} not found")
            return False
        
        print(f"📋 Found user: {user.email} (ID: {user.id})")
        
        # Use SubscriptionService method
        success = SubscriptionService.update_user_subscription(
            user_id=user.id,
            stripe_customer_id=f"test_customer_{email.replace('@', '_').replace('.', '_')}",
            db=db
        )
        
        if success:
            # Refresh user object to get updated data
            db.refresh(user)
            print(f"✅ Subscription activated!")
            print(f"   Start: {user.subscription_start_date}")
            print(f"   End: {user.subscription_end_date}")
            print(f"   Stripe ID: {user.stripe_customer_id}")
            print(f"   Is Subscribed: {user.is_subscribed}")
            return True
        else:
            print(f"❌ Failed to activate subscription")
            return False
            
    except Exception as e:
        print(f"❌ Error: {e}")
        return False
    finally:
        db.close()

def deactivate_subscription_direct(email: str):
    """Directly deactivate subscription in database"""
    db = get_db_session()
    try:
        user = find_user_by_email(email, db)
        if not user:
            print(f"❌ User {email} not found")
            return False
        
        print(f"📋 Found user: {user.email} (ID: {user.id})")
        
        # Deactivate subscription
        user.is_subscribed = False
        user.subscription_start_date = None
        user.subscription_end_date = None
        user.stripe_customer_id = None
        user.updated_at = datetime.now(timezone.utc)
        
        db.commit()
        
        print(f"✅ Subscription deactivated!")
        return True
        
    except Exception as e:
        print(f"❌ Error: {e}")
        db.rollback()
        return False
    finally:
        db.close()

def check_subscription_status_direct(email: str):
    """Check subscription status directly from database"""
    db = get_db_session()
    try:
        user = find_user_by_email(email, db)
        if not user:
            print(f"❌ User {email} not found")
            return False
        
        print(f"📋 User: {user.email}")
        print(f"   ID: {user.id}")
        print(f"   Is Subscribed: {user.is_subscribed}")
        print(f"   Start Date: {user.subscription_start_date}")
        print(f"   End Date: {user.subscription_end_date}")
        print(f"   Stripe Customer ID: {user.stripe_customer_id}")
        
        # Check using SubscriptionService
        is_active = SubscriptionService.check_user_subscription_status(user)
        print(f"   Active Subscription: {is_active}")
        
        # Check task creation ability
        can_create = SubscriptionService.can_user_create_task(user, db)
        print(f"   Can Create Tasks: {can_create}")
        
        return True
        
    except Exception as e:
        print(f"❌ Error: {e}")
        return False
    finally:
        db.close()

def list_all_users():
    """List all users with subscription status"""
    db = get_db_session()
    try:
        users = db.query(User).all()
        
        print(f"📋 Found {len(users)} users:")
        print("-" * 80)
        
        for user in users:
            is_active = SubscriptionService.check_user_subscription_status(user)
            can_create = SubscriptionService.can_user_create_task(user, db)
            
            print(f"👤 {user.email}")
            print(f"   ID: {user.id}")
            print(f"   Subscribed: {user.is_subscribed}")
            print(f"   Active: {is_active}")
            print(f"   Can Create Tasks: {can_create.get('can_create', False)}")
            if user.subscription_end_date:
                print(f"   Expires: {user.subscription_end_date}")
            print()
        
        return True
        
    except Exception as e:
        print(f"❌ Error: {e}")
        return False
    finally:
        db.close()

def reset_daily_count_direct(email: str):
    """Reset daily task count for user"""
    db = get_db_session()
    try:
        user = find_user_by_email(email, db)
        if not user:
            print(f"❌ User {email} not found")
            return False
        
        # Delete daily task count records
        today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        db.query(DailyTaskCount).filter(
            DailyTaskCount.user_id == user.id,
            DailyTaskCount.task_date == today
        ).delete()
        
        db.commit()
        print(f"✅ Reset daily task count for {email}")
        return True
        
    except Exception as e:
        print(f"❌ Error: {e}")
        db.rollback()
        return False
    finally:
        db.close()

def main():
    """Main function"""
    print("🔧 Direct Database Subscription Manager")
    print("=" * 50)
    
    if len(sys.argv) < 2:
        print("Usage:")
        print("  python3 direct_subscription_test.py <command> [email]")
        print()
        print("Commands:")
        print("  users                    - List all users")
        print("  activate <email>         - Activate subscription for user")
        print("  deactivate <email>       - Deactivate subscription for user")
        print("  status <email>           - Check subscription status")
        print("  reset <email>            - Reset daily task count")
        print("  demo                     - Run full demo")
        return 1
    
    command = sys.argv[1].lower()
    
    if command == "users":
        list_all_users()
        
    elif command == "demo":
        test_email = "test@gmail.com"
        print(f"🎬 Running demo with {test_email}")
        print()
        
        print("1. Initial status check:")
        check_subscription_status_direct(test_email)
        print()
        
        print("2. Activating subscription:")
        activate_subscription_direct(test_email)
        print()
        
        print("3. Status after activation:")
        check_subscription_status_direct(test_email)
        print()
        
        print("4. Resetting daily count:")
        reset_daily_count_direct(test_email)
        print()
        
        print("5. Deactivating subscription:")
        deactivate_subscription_direct(test_email)
        print()
        
        print("6. Final status:")
        check_subscription_status_direct(test_email)
        
    elif command in ["activate", "deactivate", "status", "reset"]:
        if len(sys.argv) < 3:
            print("❌ Email address required for this command")
            return 1
            
        email = sys.argv[2]
        
        if command == "activate":
            activate_subscription_direct(email)
        elif command == "deactivate":
            deactivate_subscription_direct(email)
        elif command == "status":
            check_subscription_status_direct(email)
        elif command == "reset":
            reset_daily_count_direct(email)
            
    else:
        print(f"❌ Unknown command: {command}")
        return 1
    
    return 0

if __name__ == "__main__":
    sys.exit(main())