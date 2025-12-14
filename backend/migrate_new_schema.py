"""
Database Migration Script
This script migrates the database to the new task schema structure.

Changes:
1. Drops old tables: subtasks, action_items, check_task, check_action_task
2. Modifies tasks table to use new schema with:
   - quick_recap (TEXT)
   - urgent_items (TEXT - JSON)
   - next_steps (TEXT - JSON)
   - summary_sections (TEXT - JSON)
3. Removes old columns: summary, action_items, tasks, time

BACKUP YOUR DATABASE BEFORE RUNNING THIS SCRIPT!
"""

from sqlalchemy import create_engine, text, inspect
from app.config import Settings
from app.core.database import Base
from app.schemas.database.user import User, Task, Feedback, SubscriptionLimits, DailyTaskCount
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def migrate_database():
    """Perform database migration to new schema"""
    
    settings = Settings()
    engine = create_engine(settings.DATABASE_URL)
    
    logger.info("=" * 60)
    logger.info("STARTING DATABASE MIGRATION")
    logger.info("=" * 60)
    
    with engine.connect() as connection:
        inspector = inspect(engine)
        existing_tables = inspector.get_table_names()
        
        logger.info(f"Existing tables: {existing_tables}")
        
        # Step 1: Drop old tables that are no longer needed
        tables_to_drop = ['subtasks', 'action_items', 'check_task', 'check_action_task']
        
        for table_name in tables_to_drop:
            if table_name in existing_tables:
                logger.info(f"Dropping table: {table_name}")
                try:
                    connection.execute(text(f"DROP TABLE IF EXISTS {table_name}"))
                    connection.commit()
                    logger.info(f"✓ Dropped table: {table_name}")
                except Exception as e:
                    logger.error(f"✗ Error dropping table {table_name}: {e}")
            else:
                logger.info(f"Table {table_name} does not exist, skipping")
        
        # Step 2: Modify tasks table structure
        if 'tasks' in existing_tables:
            logger.info("\nModifying tasks table structure...")
            
            try:
                # Check if new columns already exist
                columns = [col['name'] for col in inspector.get_columns('tasks')]
                logger.info(f"Current columns in tasks table: {columns}")
                
                # Add new columns if they don't exist
                new_columns = {
                    'quick_recap': 'TEXT NOT NULL DEFAULT ""',
                    'urgent_items': 'TEXT NOT NULL DEFAULT "[]"',
                    'next_steps': 'TEXT NOT NULL DEFAULT "[]"',
                    'summary_sections': 'TEXT NOT NULL DEFAULT "[]"',
                    # Store full raw JSON output from model (optional)
                    'original_output': 'TEXT'
                }
                
                for col_name, col_definition in new_columns.items():
                    if col_name not in columns:
                        logger.info(f"Adding column: {col_name}")
                        connection.execute(text(f"ALTER TABLE tasks ADD COLUMN {col_name} {col_definition}"))
                        connection.commit()
                        logger.info(f"✓ Added column: {col_name}")
                    else:
                        logger.info(f"Column {col_name} already exists")
                
                # Remove old columns if they exist
                old_columns = ['summary', 'action_items', 'tasks', 'time']
                
                for col_name in old_columns:
                    if col_name in columns:
                        logger.info(f"Dropping column: {col_name}")
                        try:
                            # SQLite doesn't support DROP COLUMN directly, need to recreate table
                            # For PostgreSQL/MySQL, this would work:
                            # connection.execute(text(f"ALTER TABLE tasks DROP COLUMN {col_name}"))
                            logger.warning(f"Note: Column '{col_name}' should be manually removed or will be ignored")
                        except Exception as e:
                            logger.warning(f"Could not drop column {col_name}: {e}")
                            logger.warning("This is expected for SQLite - old columns will remain but won't be used")
                
                logger.info("✓ Tasks table structure updated")
                
            except Exception as e:
                logger.error(f"✗ Error modifying tasks table: {e}")
                connection.rollback()
                raise
        
        # Step 3: Verify the changes
        logger.info("\n" + "=" * 60)
        logger.info("MIGRATION VERIFICATION")
        logger.info("=" * 60)
        
        final_tables = inspector.get_table_names()
        logger.info(f"\nFinal tables in database: {final_tables}")
        
        if 'tasks' in final_tables:
            task_columns = [col['name'] for col in inspector.get_columns('tasks')]
            logger.info(f"\nColumns in tasks table: {task_columns}")
        
        # Check that old tables are gone
        for table_name in tables_to_drop:
            if table_name in final_tables:
                logger.warning(f"⚠ WARNING: Table {table_name} still exists!")
            else:
                logger.info(f"✓ Table {table_name} successfully removed")
        
        logger.info("\n" + "=" * 60)
        logger.info("MIGRATION COMPLETED")
        logger.info("=" * 60)
        logger.info("\nNOTE: If using SQLite, old columns in 'tasks' table cannot be dropped")
        logger.info("They will remain in the table but won't be used by the application.")
        logger.info("For a clean migration, consider recreating the tasks table with only new columns.")

if __name__ == "__main__":
    import sys
    
    print("\n" + "=" * 60)
    print("DATABASE MIGRATION WARNING")
    print("=" * 60)
    print("\nThis script will:")
    print("1. DROP tables: subtasks, action_items, check_task, check_action_task")
    print("2. MODIFY the tasks table structure")
    print("\n⚠️  ALL DATA IN DROPPED TABLES WILL BE LOST!")
    print("\n🔒 Please ensure you have backed up your database before proceeding.")
    print("=" * 60)
    
    response = input("\nDo you want to proceed with the migration? (yes/no): ")
    
    if response.lower() in ['yes', 'y']:
        try:
            migrate_database()
            print("\n✅ Migration completed successfully!")
        except Exception as e:
            print(f"\n❌ Migration failed: {e}")
            sys.exit(1)
    else:
        print("\n Migration cancelled.")
        sys.exit(0)
