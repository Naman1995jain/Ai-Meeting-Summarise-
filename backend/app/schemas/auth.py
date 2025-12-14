from pydantic import BaseModel, EmailStr, Field
from uuid import UUID

class RegisterOTPRequest(BaseModel):
    email: EmailStr = Field(..., description="User's email address")

class RegisterOTPResponse(BaseModel):
    user_id: UUID
    otp: str  # For now, return OTP directly since email isn't implemented

class VerifyOTPRequest(BaseModel):
    user_id: UUID = Field(..., description="User ID from register-otp response")
    otp: str = Field(..., description="6-digit OTP", min_length=6, max_length=6)

class VerifyOTPResponse(BaseModel):
    token: str = Field(..., description="JWT token for authentication")