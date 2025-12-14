import os
from pathlib import Path
from typing import List, Optional

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Base directory of the project
BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    
    DB_HOST: str = Field(..., env="DB_HOST")
    DB_PORT: int = Field(..., env="DB_PORT")
    DB_NAME: str = Field(..., env="DB_NAME")
    DB_USER: str = Field(..., env="DB_USER")
    DB_PASSWORD: Optional[str] = Field("", env="DB_PASSWORD")  # Allow empty password
    JWT_SECRET: str = Field(..., env="JWT_SECRET")
    
    @property
    def DATABASE_URL(self) -> str:
        """
        Dynamically construct the MySQL DATABASE_URL.
        """
        return f"mysql+pymysql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
    
    # API settings
    API_VERSION: str = "1.0.0"
    DEBUG: bool = Field(default=False)

    # CORS settings
    CORS_ORIGINS: List[str] = Field(default=["*"])

    # Directories
    DATA_DIR: Path = Field(default=BASE_DIR / "data")
    MODEL_DIR: Path = Field(default=BASE_DIR / "models")
    T5_MODEL_DIR: Path = Field(
        default_factory=lambda: BASE_DIR / "models" / "flan-t5-base"
    )
    
    # Audio storage directories
    @property
    def AUDIO_DIR(self) -> Path:
        return self.DATA_DIR / "audio"
    
    @property
    def ORIGINAL_AUDIO_DIR(self) -> Path:
        return self.AUDIO_DIR / "original"
    
    @property
    def PROCESSED_AUDIO_DIR(self) -> Path:
        return self.AUDIO_DIR / "processed"

    # Gemini API
    GEMINI_API_KEY: str = Field(default=os.getenv("GEMINI_API_KEY", ""))
    GEMINI_MODEL: str = Field(default="gemini-2.0-flash")
    GEMINI_2_5_PRO_MODEL: str = Field(default="gemini-2.5-pro")
    
    
    #Nvidia API key
    # NVIDIA API
    NVIDIA_API_KEY: str = Field(default=os.getenv("NVIDIA_API_KEY"))
    NVIDIA_MODEL: str = Field(default="meta/llama-3.1-70b-instruct")
    NVIDIA_API_ENDPOINT: str = Field(default="https://integrate.api.nvidia.com/v1")
    
    # Grok API
    GROK_API_KEY: str = Field(default=os.getenv("GROK_API_KEY", ""))
    GROK_MODEL: str = Field(default="groq/compound")
    # GROK_MODEL: str = Field(default="groq/compound")
    GROK_API_ENDPOINT: str = Field(default="https://api.groq.com/openai/v1")
    
    # Ollama API - Production deployment options:
    # Option 1: Docker service - http://ollama:11434 (if using docker-compose)
    # Option 2: Remote server - http://your-ollama-server.com:11434
    # Option 3: Cloud instance - http://192.168.1.100:11434 
    # Option 4: Kubernetes service - http://ollama-service.default.svc.cluster.local:11434
    OLLAMA_API_ENDPOINT: str = Field(default=os.getenv("OLLAMA_API_ENDPOINT", "http://localhost:11434"))
    OLLAMA_MODEL: str = Field(default=os.getenv("OLLAMA_MODEL", "gemma3:4b"))
    
    # Fail2ban settings for OTP verification
    MAX_OTP_ATTEMPTS: int = Field(default=3, env="MAX_OTP_ATTEMPTS")
    OTP_LOCKOUT_DURATION_SECONDS: int = Field(default=60, env="OTP_LOCKOUT_DURATION_SECONDS")
    
    # Stripe settings
    STRIPE_SECRET_KEY: str = Field(default=os.getenv("STRIPE_SECRET_KEY", ""))
    STRIPE_WEBHOOK_SECRET: str = Field(default=os.getenv("STRIPE_WEBHOOK_SECRET", ""))
    STRIPE_PRODUCT_ID: str = Field(default=os.getenv("STRIPE_PRODUCT_ID", ""))
    SUBSCRIPTION_PAYMENT_LINK: str = Field(default=os.getenv("SUBSCRIPTION_PAYMENT_LINK", ""))
    
    # Yearly subscription settings
    STRIPE_YEARLY_PRODUCT_ID: str = Field(default=os.getenv("STRIPE_YEARLY_PRODUCT_ID", "prod_TQB0rdW7OeQhTi"))
    YEARLY_SUBSCRIPTION_PAYMENT_LINK: str = Field(default=os.getenv("YEARLY_SUBSCRIPTION_PAYMENT_LINK", "https://buy.stripe.com/test_cNi3cx8q071KdE3gMNgYU08"))
    
    
    # Tell Pydantic-Settings where to find our .env
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8"
    )

    @model_validator(mode="after")
    def ensure_dirs_exist(self):
        # Create data and model directories if they don't exist
        try:
            self.DATA_DIR.mkdir(parents=True, exist_ok=True)
            self.MODEL_DIR.mkdir(parents=True, exist_ok=True)

            # Create audio directories
            audio_dir = self.DATA_DIR / "audio"
            audio_dir.mkdir(parents=True, exist_ok=True)
            (audio_dir / "original").mkdir(parents=True, exist_ok=True)
            (audio_dir / "processed").mkdir(parents=True, exist_ok=True)
        except Exception:
            # If for some reason the paths are not Path objects or creation fails,
            # just skip directory creation to avoid breaking validation.
            pass

        return self
    
settings = Settings()