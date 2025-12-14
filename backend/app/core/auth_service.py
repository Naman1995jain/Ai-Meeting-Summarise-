import logging
import uuid
from sqlalchemy.orm import Session
from datetime import datetime, timezone, timedelta
from app.schemas.database.user import User, OTP
from app.utils.responses import APIResponse, error_messages
from app.utils.auth import generate_otp, encrypt_otp, decrypt_otp, create_jwt_token
from app.schemas.auth import RegisterOTPResponse, VerifyOTPResponse
from app.core.fail2ban_service import check_account_lockout, record_failed_attempt, reset_failed_attempts, get_remaining_lockout_time
from fastapi import HTTPException

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def register_or_login_user(email: str, db: Session) -> RegisterOTPResponse:
    """
    Register a new user or initiate login for an existing user by generating an OTP.
    """
    logger.info(f"Registering or logging in user with email: {email}")
    # Check if user exists
    user = db.query(User).filter(User.email == email).first()
    
    if not user:
        logger.info("User not found, creating new user")
        user = User(email=email)
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.is_active:
        logger.warning("User is inactive")
        APIResponse.error(error_messages.USER_NOT_FOUND, 404)

    # Generate OTP
    otp = generate_otp()
    encrypted_otp = encrypt_otp(otp)
    
    # Store OTP with 5-minute expiry using timezone-aware datetime
    current_time = datetime.now(timezone.utc)
    otp_expiry = current_time + timedelta(minutes=5)
    logger.info(f"Current UTC time: {current_time}, OTP expires at: {otp_expiry}")
    db_otp = OTP(
        user_id=user.id,
        otp_code=encrypted_otp,
        expires_at=otp_expiry,
        created_at=current_time
    )
    db.add(db_otp)
    try:
        db.commit()
        db.refresh(db_otp)
    except Exception as e:
        logger.error(f"Failed to save OTP: {str(e)}", exc_info=True)
        db.rollback()
        APIResponse.error(error_messages.DATABASE_ERROR, 500)
    logger.info(f"OTP generated for user_id: {user.id}, otp: {otp}, expires_at: {db_otp.expires_at}")

    return RegisterOTPResponse(user_id=user.id, otp=otp)

def verify_user_otp(user_id: str, otp: str, db: Session) -> VerifyOTPResponse:
    logger.info(f"Verifying OTP for user_id: {user_id}, otp: {otp}")
    try:
        # Validate UUID
        try:
            uuid.UUID(user_id)
        except ValueError:
            logger.error("Invalid user_id format")
            APIResponse.error(message="Invalid user_id format", status_code=400)

        # Check if account is locked due to failed attempts
        if check_account_lockout(user_id, db):
            remaining_time = get_remaining_lockout_time(user_id, db)
            logger.warning(f"Account locked for user_id: {user_id}, remaining time: {remaining_time}s")
            APIResponse.error(
                message=f"{error_messages.ACCOUNT_LOCKED} Try again in {remaining_time} seconds.", 
                status_code=429
            )

        # Fetch the most recent unused OTP
        logger.info("Querying latest unused OTP from database")
        db_otp = db.query(OTP).filter(
            OTP.user_id == user_id,
            OTP.is_used == False
        ).order_by(OTP.created_at.desc()).first()

        if not db_otp:
            logger.warning("No valid OTP found")
            # Record failed attempt for non-existent OTP
            record_failed_attempt(user_id, db)
            APIResponse.error(message=error_messages.INVALID_OTP, status_code=400)

        logger.info(f"OTP found: code={db_otp.otp_code}, expires_at={db_otp.expires_at}")

        # Use timezone-aware datetime for comparison
        current_time = datetime.now(timezone.utc)

        # Force expires_at to be timezone-aware if it's not
        if db_otp.expires_at.tzinfo is None:
            expires_at = db_otp.expires_at.replace(tzinfo=timezone.utc)
        else:
            expires_at = db_otp.expires_at

        logger.info(f"Current UTC time for verification: {current_time}, expires_at: {expires_at}")

        if expires_at < current_time:
            logger.warning(f"OTP expired: expires_at={expires_at}, current_time={current_time}")
            # Record failed attempt for expired OTP
            record_failed_attempt(user_id, db)
            APIResponse.error(message=error_messages.OTP_EXPIRED, status_code=400)

        decrypted_otp = decrypt_otp(db_otp.otp_code)
        logger.info(f"Decrypted OTP from DB: {decrypted_otp}, User provided OTP: {otp}")

        if decrypted_otp != otp:
            logger.warning("Invalid OTP provided")
            # Record failed attempt for wrong OTP
            record_failed_attempt(user_id, db)
            APIResponse.error(message=error_messages.INVALID_OTP, status_code=400)

        # OTP is valid - reset failed attempts and mark OTP as used
        reset_failed_attempts(user_id, db)
        
        # Mark OTP as used
        db_otp.is_used = True
        try:
            db.commit()
            logger.info("OTP marked as used")
        except Exception as commit_error:
            logger.error(f"Commit failed: {str(commit_error)}", exc_info=True)
            db.rollback()
            APIResponse.error(message=error_messages.DATABASE_ERROR, status_code=500)

        # Generate JWT token
        logger.info("Generating JWT token")
        try:
            token = create_jwt_token(user_id)
        except Exception as jwt_error:
            logger.error(f"JWT creation failed: {str(jwt_error)}", exc_info=True)
            APIResponse.error(message=error_messages.INTERNAL_ERROR, status_code=500)

        logger.info("JWT token generated successfully - OTP verification completed")
        return VerifyOTPResponse(token=token)

    except HTTPException as e:
        logger.warning(f"HTTP exception: {str(e)}")
        db.rollback()
        raise e
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}", exc_info=True)
        db.rollback()
        APIResponse.error(message=f"{error_messages.INTERNAL_ERROR}: {str(e)}", status_code=500)