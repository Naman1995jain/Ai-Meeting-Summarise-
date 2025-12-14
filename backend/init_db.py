from app.core.database import Base, engine
from app.schemas.database.user import User, OTP, Task, Feedback, SubscriptionLimits, DailyTaskCount, OTPAttempt

def init_db():
    """Initialize database with new schema (removed: CheckTask, CheckActionTask, ActionItem, Subtask)"""
    Base.metadata.create_all(bind=engine)
    print("✅ Database initialized successfully with new schema!")
    print("Tables created: users, otps, otp_attempts, tasks, feedback, subscription_limits, daily_task_count")

if __name__ == "__main__":
    init_db()