"""
Migration script to add dislike_feedback column to tasks table
This column will store optional feedback text when users dislike a task
"""

import sys
from sqlalchemy import text
from app.core.database import engine, SessionLocal

def migrate():
    """Add dislike_feedback column to tasks table"""
    db = SessionLocal()
    try:
        # Check if column already exists
        check_query = text("""
            SELECT COUNT(*) 
            FROM information_schema.columns 
            WHERE table_name='tasks' 
            AND column_name='dislike_feedback'
        """)
        
        result = db.execute(check_query)
        column_exists = result.scalar() > 0
        
        if column_exists:
            print("✓ Column 'dislike_feedback' already exists in tasks table")
            return True
        
        # Add the new column
        alter_query = text("""
            ALTER TABLE tasks 
            ADD COLUMN dislike_feedback TEXT NULL
        """)
        
        db.execute(alter_query)
        db.commit()
        
        print("✓ Successfully added 'dislike_feedback' column to tasks table")
        print("  - Column is nullable (NULL by default)")
        print("  - Will store user feedback text when they dislike a task")
        
        return True
        
    except Exception as e:
        print(f"✗ Error during migration: {str(e)}")
        db.rollback()
        return False
    finally:
        db.close()

if __name__ == "__main__":
    print("Starting migration: Adding dislike_feedback column to tasks table...")
    print("-" * 60)
    
    success = migrate()
    
    print("-" * 60)
    if success:
        print("Migration completed successfully!")
        sys.exit(0)
    else:
        print("Migration failed!")
        sys.exit(1)
