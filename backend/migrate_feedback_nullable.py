"""
Migration script to update feedback column to allow NULL values
This allows tasks to start with no feedback (null) instead of defaulting to 0
"""
import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import create_engine, text
from app.config import SQLALCHEMY_DATABASE_URL
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def migrate_feedback_column():
    """Update feedback column to allow NULL values"""
    engine = create_engine(SQLALCHEMY_DATABASE_URL)
    
    try:
        with engine.connect() as connection:
            logger.info("Starting migration: Making feedback column nullable")
            
            # First, check if column exists and its current state
            result = connection.execute(text("""
                SELECT COLUMN_NAME, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_TYPE
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'tasks'
                AND COLUMN_NAME = 'feedback'
            """))
            
            column_info = result.fetchone()
            if column_info:
                logger.info(f"Current feedback column: nullable={column_info[1]}, default={column_info[2]}, type={column_info[3]}")
            else:
                logger.error("Feedback column not found!")
                return
            
            # Modify the column to allow NULL and set default to NULL
            logger.info("Modifying feedback column to allow NULL values...")
            connection.execute(text("""
                ALTER TABLE tasks 
                MODIFY COLUMN feedback INT NULL DEFAULT NULL
            """))
            
            connection.commit()
            logger.info("✓ Successfully updated feedback column to allow NULL values")
            
            # Verify the change
            result = connection.execute(text("""
                SELECT COLUMN_NAME, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_TYPE
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'tasks'
                AND COLUMN_NAME = 'feedback'
            """))
            
            column_info = result.fetchone()
            logger.info(f"Updated feedback column: nullable={column_info[1]}, default={column_info[2]}, type={column_info[3]}")
            
            # Optional: Update existing rows with feedback=0 to NULL if you want a clean slate
            logger.info("Do you want to update existing tasks with feedback=0 to NULL? (y/n)")
            # For automated migration, you can comment out the input and set this directly
            # choice = 'y'  # Uncomment to auto-update
            choice = input().strip().lower()
            
            if choice == 'y':
                logger.info("Updating existing tasks with feedback=0 to NULL...")
                result = connection.execute(text("""
                    UPDATE tasks 
                    SET feedback = NULL 
                    WHERE feedback = 0
                """))
                connection.commit()
                logger.info(f"✓ Updated {result.rowcount} tasks")
            else:
                logger.info("Skipping update of existing records")
            
    except Exception as e:
        logger.error(f"Migration failed: {e}", exc_info=True)
        raise
    finally:
        engine.dispose()

if __name__ == "__main__":
    logger.info("=" * 50)
    logger.info("Feedback Column Migration")
    logger.info("=" * 50)
    migrate_feedback_column()
    logger.info("Migration completed successfully!")
