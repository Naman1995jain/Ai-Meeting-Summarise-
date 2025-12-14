"""
Migration script to add yearly subscription fields to the users table
"""
import sys
from sqlalchemy import create_engine, Column, String, DateTime, text
from sqlalchemy.orm import sessionmaker
from app.config import settings
from app.schemas.database.user import Base, User
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def migrate():
    """Add yearly subscription fields to users table"""
    try:
        # Create database connection
        engine = create_engine(settings.DATABASE_URL)
        Session = sessionmaker(bind=engine)
        session = Session()
        
        logger.info("Starting migration to add yearly subscription fields...")
        
        # Check if columns already exist
        result = session.execute(text("""
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'users' 
            AND TABLE_SCHEMA = DATABASE()
            AND COLUMN_NAME IN ('year_subscription_start_date', 'year_subscription_end_date', 'year_stripe_customer_id')
        """))
        existing_columns = [row[0] for row in result]
        
        if len(existing_columns) == 3:
            logger.info("All yearly subscription columns already exist. Skipping migration.")
            session.close()
            return True
            
        # Add year_subscription_start_date column if it doesn't exist
        if 'year_subscription_start_date' not in existing_columns:
            logger.info("Adding year_subscription_start_date column...")
            session.execute(text("""
                ALTER TABLE users 
                ADD COLUMN year_subscription_start_date DATETIME NULL
            """))
            session.commit()
            logger.info("✓ Added year_subscription_start_date column")
        else:
            logger.info("year_subscription_start_date column already exists")
        
        # Add year_subscription_end_date column if it doesn't exist
        if 'year_subscription_end_date' not in existing_columns:
            logger.info("Adding year_subscription_end_date column...")
            session.execute(text("""
                ALTER TABLE users 
                ADD COLUMN year_subscription_end_date DATETIME NULL
            """))
            session.commit()
            logger.info("✓ Added year_subscription_end_date column")
        else:
            logger.info("year_subscription_end_date column already exists")
        
        # Add year_stripe_customer_id column if it doesn't exist
        if 'year_stripe_customer_id' not in existing_columns:
            logger.info("Adding year_stripe_customer_id column...")
            session.execute(text("""
                ALTER TABLE users 
                ADD COLUMN year_stripe_customer_id VARCHAR(255) NULL
            """))
            session.commit()
            logger.info("✓ Added year_stripe_customer_id column")
        else:
            logger.info("year_stripe_customer_id column already exists")
        
        logger.info("✅ Migration completed successfully!")
        session.close()
        return True
        
    except Exception as e:
        logger.error(f"❌ Migration failed: {e}")
        session.rollback()
        session.close()
        return False

if __name__ == "__main__":
    success = migrate()
    sys.exit(0 if success else 1)
