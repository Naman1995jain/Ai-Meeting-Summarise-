from sqlalchemy import Column, String, Boolean, DateTime, Integer, ForeignKey, Text
from app.core.database import Base
import uuid
from datetime import datetime, timezone

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String(255), nullable=False, unique=True, index=True)
    # Store timestamps in UTC
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    is_active = Column(Boolean, nullable=False, default=True)
    
    # Subscription fields
    is_subscribed = Column(Boolean, nullable=False, default=False)
    subscription_start_date = Column(DateTime, nullable=True)
    subscription_end_date = Column(DateTime, nullable=True)
    stripe_customer_id = Column(String(255), nullable=True, unique=True)
    
    # Yearly subscription fields
    year_subscription_start_date = Column(DateTime, nullable=True)
    year_subscription_end_date = Column(DateTime, nullable=True)
    year_stripe_customer_id = Column(String(255), nullable=True)

class OTP(Base):
    __tablename__ = "otps"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    otp_code = Column(String(6), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    is_used = Column(Boolean, nullable=False, default=False)

class OTPAttempt(Base):
    __tablename__ = "otp_attempts"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    attempt_count = Column(Integer, nullable=False, default=0)
    locked_until = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

class Task(Base):
    __tablename__ = "tasks"

    id = Column(String(255), primary_key=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    original_input = Column(Text, nullable=False)
    # Raw JSON output from model (stringified JSON). Optional because older rows won't have this.
    original_output = Column(Text, nullable=True)
    title = Column(String(255), nullable=False)
    
    # New JSON structure fields from summary.py
    quick_recap = Column(Text, nullable=False)  # Detailed overview
    urgent_items = Column(Text, nullable=False)  # JSON array of urgent items
    next_steps = Column(Text, nullable=False)  # JSON array of action items
    summary_sections = Column(Text, nullable=False)  # JSON array of summary sections
    key_questions = Column(Text, nullable=True)  # JSON array of follow-up questions
    
    # Metadata fields
    project = Column(String(255), nullable=False, default="Unspecified")
    assignee = Column(String(255), nullable=False, default="Unassigned")
    status = Column(String(50), nullable=False, default="In Progress")
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    feedback = Column(Integer, nullable=True, default=None)
    dislike_feedback = Column(Text, nullable=True, default=None)
    model = Column(String(50), nullable=False, default="unknown")

class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

class SubscriptionLimits(Base):
    __tablename__ = "subscription_limits"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    limit_type = Column(String(50), nullable=False, unique=True)  # e.g., 'daily_task_limit'
    limit_value = Column(Integer, nullable=False, default=10)
    description = Column(String(255), nullable=True)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

class DailyTaskCount(Base):
    __tablename__ = "daily_task_count"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_date = Column(DateTime, nullable=False)  # Date for the task count (stored as date start of day)
    task_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))