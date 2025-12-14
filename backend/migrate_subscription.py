"""
Migration script to add subscription-related tables and user fields.
Run this after updating the schemas to ensure database has the new tables.
"""

from app.core.database import engine, Base
from app.schemas.database.user import User, SubscriptionLimits, DailyTaskCount
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def migrate_database():
    """Add subscription-related fields and tables to the database"""
    
    # Create a session
    Session = sessionmaker(bind=engine)
    session = Session()
    
    try:
        logger.info("Starting subscription migration...")
        
        # Add new columns to existing users table
        try:
            # Check if columns already exist before adding them
            result = session.execute(text("SHOW COLUMNS FROM users LIKE 'is_subscribed'"))
            if not result.fetchone():
                logger.info("Adding is_subscribed column to users table...")
                session.execute(text("ALTER TABLE users ADD COLUMN is_subscribed BOOLEAN NOT NULL DEFAULT FALSE"))
                
            result = session.execute(text("SHOW COLUMNS FROM users LIKE 'subscription_start_date'"))
            if not result.fetchone():
                logger.info("Adding subscription_start_date column to users table...")
                session.execute(text("ALTER TABLE users ADD COLUMN subscription_start_date DATETIME NULL"))
                
            result = session.execute(text("SHOW COLUMNS FROM users LIKE 'subscription_end_date'"))
            if not result.fetchone():
                logger.info("Adding subscription_end_date column to users table...")
                session.execute(text("ALTER TABLE users ADD COLUMN subscription_end_date DATETIME NULL"))
                
            result = session.execute(text("SHOW COLUMNS FROM users LIKE 'stripe_customer_id'"))
            if not result.fetchone():
                logger.info("Adding stripe_customer_id column to users table...")
                session.execute(text("ALTER TABLE users ADD COLUMN stripe_customer_id VARCHAR(255) NULL UNIQUE"))
                
            session.commit()
            logger.info("Successfully added new columns to users table")
            
        except Exception as e:
            logger.error(f"Error adding columns to users table: {e}")
            session.rollback()
            
        # Create new tables
        logger.info("Creating new tables...")
        Base.metadata.create_all(bind=engine)
        
        # Insert default subscription limit if it doesn't exist
        try:
            existing_limit = session.execute(
                text("SELECT * FROM subscription_limits WHERE limit_type = 'daily_task_limit'")
            ).fetchone()
            
            if not existing_limit:
                logger.info("Creating default daily task limit...")
                session.execute(text("""
                    INSERT INTO subscription_limits (id, limit_type, limit_value, description, created_at, updated_at)
                    VALUES (UUID(), 'daily_task_limit', 10, 'Default daily task creation limit for non-subscribers', NOW(), NOW())
                """))
                session.commit()
                logger.info("Created default daily task limit of 10")
            else:
                logger.info("Daily task limit already exists")
                
        except Exception as e:
            logger.error(f"Error creating default subscription limit: {e}")
            session.rollback()
        
        logger.info("Subscription migration completed successfully!")
        
    except Exception as e:
        logger.error(f"Migration failed: {e}")
        session.rollback()
        raise
    finally:
        session.close()

if __name__ == "__main__":
    migrate_database()