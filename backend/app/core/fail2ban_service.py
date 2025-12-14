import logging
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from app.schemas.database.user import OTPAttempt
from app.config import settings
from app.utils.responses import APIResponse, error_messages

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def check_account_lockout(user_id: str, db: Session) -> bool:
    """
    Check if user account is currently locked due to failed OTP attempts.
    Returns True if account is locked, False otherwise.
    """
    logger.info(f"Checking account lockout status for user_id: {user_id}")
    
    current_time = datetime.now(timezone.utc)
    
    # Find the user's attempt record
    attempt_record = db.query(OTPAttempt).filter(OTPAttempt.user_id == user_id).first()
    
    if not attempt_record:
        logger.info("No attempt record found, account not locked")
        return False
    
    # Check if account is currently locked
    if attempt_record.locked_until:
        # Ensure both datetimes are timezone-aware for comparison
        if attempt_record.locked_until.tzinfo is None:
            locked_until = attempt_record.locked_until.replace(tzinfo=timezone.utc)
        else:
            locked_until = attempt_record.locked_until
            
        if locked_until > current_time:
            logger.warning(f"Account locked until: {locked_until}")
            return True
    
    # If lock period has expired, reset the attempt count
    if attempt_record.locked_until:
        if attempt_record.locked_until.tzinfo is None:
            locked_until = attempt_record.locked_until.replace(tzinfo=timezone.utc)
        else:
            locked_until = attempt_record.locked_until
            
        if locked_until <= current_time:
            logger.info("Lock period expired, resetting attempt count")
            attempt_record.attempt_count = 0
            attempt_record.locked_until = None
            attempt_record.updated_at = current_time
            db.commit()
    
    return False

def record_failed_attempt(user_id: str, db: Session) -> None:
    """
    Record a failed OTP attempt and lock account if max attempts reached.
    """
    logger.info(f"Recording failed OTP attempt for user_id: {user_id}")
    
    current_time = datetime.now(timezone.utc)
    
    # Find or create attempt record
    attempt_record = db.query(OTPAttempt).filter(OTPAttempt.user_id == user_id).first()
    
    if not attempt_record:
        logger.info("Creating new attempt record")
        attempt_record = OTPAttempt(
            user_id=user_id,
            attempt_count=1,
            created_at=current_time,
            updated_at=current_time
        )
        db.add(attempt_record)
    else:
        # If account was previously locked but lock expired, reset count
        if attempt_record.locked_until and attempt_record.locked_until <= current_time:
            logger.info("Previous lock expired, resetting count")
            attempt_record.attempt_count = 1
            attempt_record.locked_until = None
        else:
            attempt_record.attempt_count += 1
        
        attempt_record.updated_at = current_time
    
    logger.info(f"Current attempt count: {attempt_record.attempt_count}")
    
    # Check if max attempts reached
    if attempt_record.attempt_count >= settings.MAX_OTP_ATTEMPTS:
        logger.warning(f"Max attempts ({settings.MAX_OTP_ATTEMPTS}) reached, locking account")
        lockout_duration = timedelta(seconds=settings.OTP_LOCKOUT_DURATION_SECONDS)
        attempt_record.locked_until = current_time + lockout_duration
        
        try:
            db.commit()
            logger.info(f"Account locked until: {attempt_record.locked_until}")
            # Raise the error AFTER successful database commit
            APIResponse.error(message=error_messages.TOO_MANY_ATTEMPTS, status_code=429)
        except Exception as e:
            logger.error(f"Failed to save lockout: {str(e)}", exc_info=True)
            db.rollback()
            APIResponse.error(message=error_messages.DATABASE_ERROR, status_code=500)
    else:
        try:
            db.commit()
            logger.info("Failed attempt recorded")
        except Exception as e:
            logger.error(f"Failed to save attempt: {str(e)}", exc_info=True)
            db.rollback()
            APIResponse.error(message=error_messages.DATABASE_ERROR, status_code=500)

def reset_failed_attempts(user_id: str, db: Session) -> None:
    """
    Reset failed attempt count for successful OTP verification.
    """
    logger.info(f"Resetting failed attempts for user_id: {user_id}")
    
    attempt_record = db.query(OTPAttempt).filter(OTPAttempt.user_id == user_id).first()
    
    if attempt_record:
        attempt_record.attempt_count = 0
        attempt_record.locked_until = None
        attempt_record.updated_at = datetime.now(timezone.utc)
        
        try:
            db.commit()
            logger.info("Failed attempts reset successfully")
        except Exception as e:
            logger.error(f"Failed to reset attempts: {str(e)}", exc_info=True)
            db.rollback()

def get_remaining_lockout_time(user_id: str, db: Session) -> int:
    """
    Get remaining lockout time in seconds. Returns 0 if not locked.
    """
    current_time = datetime.now(timezone.utc)
    
    attempt_record = db.query(OTPAttempt).filter(OTPAttempt.user_id == user_id).first()
    
    if not attempt_record or not attempt_record.locked_until:
        return 0
    
    # Ensure timezone-aware comparison
    if attempt_record.locked_until.tzinfo is None:
        locked_until = attempt_record.locked_until.replace(tzinfo=timezone.utc)
    else:
        locked_until = attempt_record.locked_until
    
    if locked_until <= current_time:
        return 0
    
    remaining = (locked_until - current_time).total_seconds()
    return int(remaining)