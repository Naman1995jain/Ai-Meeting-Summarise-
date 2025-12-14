from sqlalchemy import Column, String, Boolean, DateTime, Text
from app.core.database import Base
import uuid
from datetime import datetime
try:
    # Python 3.9+: zoneinfo is in stdlib
    from zoneinfo import ZoneInfo
except Exception:
    # Fall back to pytz if zoneinfo not available in environment
    try:
        import pytz
        class ZoneInfo:
            def __init__(self, name):
                self.tz = pytz.timezone(name)
            def __repr__(self):
                return f"ZoneInfo({self.tz})"
            def utcoffset(self, dt):
                return self.tz.utcoffset(dt)
            def tzname(self, dt):
                return self.tz.tzname(dt)
            def dst(self, dt):
                return self.tz.dst(dt)
    except Exception:
        ZoneInfo = None

class DeletedAccount(Base):
    __tablename__ = "deleted_accounts"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    # User data copied from users table
    user_id = Column(String(36), nullable=False, index=True)  # Original user ID
    email = Column(String(255), nullable=False, index=True)
    
    # User's original timestamps
    user_created_at = Column(DateTime, nullable=False)
    user_updated_at = Column(DateTime, nullable=False)
    
    # Subscription fields
    is_subscribed = Column(Boolean, nullable=False, default=False)
    subscription_start_date = Column(DateTime, nullable=True)
    subscription_end_date = Column(DateTime, nullable=True)
    stripe_customer_id = Column(String(255), nullable=True)
    
    # Deletion reason and metadata
    delete_reason = Column(Text, nullable=True)  # Stores either predefined option or custom text
    
    # Deletion timestamp
    if ZoneInfo:
        deleted_at = Column(DateTime, nullable=False, default=lambda: datetime.now(ZoneInfo('Asia/Kolkata')))
    else:
        deleted_at = Column(DateTime, nullable=False, default=datetime.now)
