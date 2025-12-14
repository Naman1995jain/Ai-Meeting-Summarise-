"""
Migration script to create deleted_accounts table
Run this script to add the new deleted_accounts table to the database
"""
import sys
from pathlib import Path

# Add the parent directory to the path so we can import app modules
sys.path.append(str(Path(__file__).parent))

from app.core.database import engine, Base
from app.schemas.database.deleted_account import DeletedAccount
from app.schemas.database.user import User, OTP, OTPAttempt, Task, Feedback, SubscriptionLimits, DailyTaskCount

def migrate():
    print("Starting migration to create deleted_accounts table...")
    
    try:
        # Create the deleted_accounts table
        print("Creating deleted_accounts table...")
        DeletedAccount.__table__.create(bind=engine, checkfirst=True)
        print("✓ deleted_accounts table created successfully!")
        
        print("\nMigration completed successfully!")
        print("\nThe deleted_accounts table now includes:")
        print("  - id (primary key)")
        print("  - user_id (original user ID)")
        print("  - email")
        print("  - user_created_at, user_updated_at")
        print("  - is_subscribed, subscription_start_date, subscription_end_date, stripe_customer_id")
        print("  - delete_reason (text for storing deletion reason)")
        print("  - deleted_at (timestamp of deletion)")
        
    except Exception as e:
        print(f"❌ Error during migration: {str(e)}")
        raise

if __name__ == "__main__":
    migrate()
