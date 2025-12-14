import random
from datetime import datetime, timedelta
import pytz
from jose import jwt, JWTError
from fastapi import HTTPException
from app.config import settings
from app.utils.responses import APIResponse, error_messages
def generate_otp() -> str:
    """Generate a 6-digit OTP."""
    return str(random.randint(100000, 999999))

def create_jwt_token(user_id: str) -> str:
    """Create a JWT token for the user."""
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(pytz.UTC) + timedelta(days=31),
        "iat": datetime.now(pytz.UTC)
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")

def encrypt_otp(otp: str) -> str:
    """Placeholder for OTP encryption."""
    return otp

def decrypt_otp(encrypted_otp: str) -> str:
    """Placeholder for OTP decryption."""
    return encrypted_otp

def get_user_id_from_token(token: str) -> str:
    """Decode JWT token and return user_id."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail=error_messages.INVALID_TOKEN)
        return user_id
    except JWTError:
        raise HTTPException(status_code=401, detail=error_messages.INVALID_TOKEN)