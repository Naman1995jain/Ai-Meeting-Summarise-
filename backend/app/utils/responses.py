from fastapi import HTTPException
from typing import Any, Dict, Optional

class APIResponse:
    @staticmethod
    def success(data: Optional[Dict] = None, message: str = "Success", status_code: int = 200) -> Dict:
        return {
            "status": True,
            "status_code": status_code,
            "message": message,
            "data": data or {}
        }

    @staticmethod
    def error(message: str, status_code: int) -> None:
        raise HTTPException(
            status_code=status_code,
            detail={
                "status": False,
                "status_code": status_code,
                "message": message,
                "data": {}
            }
        )

class ErrorMessages:
    INVALID_EMAIL = "Invalid email format"
    USER_NOT_FOUND = "User not found"
    OTP_EXPIRED = "OTP has expired"
    OTP_USED = "OTP has already been used"
    INVALID_OTP = "Invalid OTP"
    USER_EXISTS = "User already exists"
    DATABASE_ERROR = "Database error occurred"
    INTERNAL_ERROR = "Internal server error"
    INVALID_FEEDBACK_COMMENT = "Feedback comment cannot be empty"
    FEEDBACK_SUBMISSION_FAILED = "Failed to submit feedback"
    INVALID_TOKEN = "Invalid or expired token"
    MISSING_AUTH_HEADER = "Authorization header missing"
    UNAUTHORIZED_ACCESS = "Unauthorized access"
    MODEL_NOT_FOUND = "Requested AI model not found"
    AI_PROCESSING_ERROR = "Error occurred while processing AI task"
    SERVER_ERROR = "We are solving errors from our side, please try agin later"
    ACCOUNT_LOCKED = "Account temporarily locked due to too many failed attempts. Please try again later."
    TOO_MANY_ATTEMPTS = "Too many failed OTP attempts. Account will be locked for security."


error_messages = ErrorMessages()