from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.auth import RegisterOTPRequest, RegisterOTPResponse, VerifyOTPRequest, VerifyOTPResponse
from app.utils.responses import APIResponse, error_messages
from app.core.auth_service import register_or_login_user, verify_user_otp
import logging


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/auth", tags=["auth"])
@router.post("/register-otp")
async def register_otp(request: RegisterOTPRequest, db: Session = Depends(get_db)):
    try:
        response = register_or_login_user(request.email, db)
        return APIResponse.success(
            data=response.dict(),
            message="OTP generated successfully"
        )
    except HTTPException as e:
        raise e
    except Exception as e:
        APIResponse.error(error_messages.INTERNAL_ERROR, 500)

@router.post("/verify-otp")
async def verify_otp(request: VerifyOTPRequest, db: Session = Depends(get_db)):
    try:
        response = verify_user_otp(str(request.user_id), request.otp, db)
        return APIResponse.success(
            data=response.dict(),
            message="OTP verified successfully"
        )
    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(f"Error in verify_otp: {str(e)}", exc_info=True)
        APIResponse.error(message=error_messages.INTERNAL_ERROR, status_code=500)