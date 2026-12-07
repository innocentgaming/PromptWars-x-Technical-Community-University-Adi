from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "MediStock AI"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    LOG_FORMAT: str = "text"
    DATABASE_URL: str = "sqlite:///./medistock.db"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"

    # Security & Auth
    JWT_SECRET_KEY: str = "dev-only-change-in-production-medistock-secret-key-2026"
    JWT_ALGORITHM: str = "HS256"
    JWT_ISSUER: str = "medistock-ai"
    JWT_AUDIENCE: str = "medistock-clients"
    JWT_EXPIRE_MINUTES: int = 480
    ENABLE_DEMO_RESET: bool = True
    RATE_LIMIT_PER_MINUTE: int = 300
    AUTH_RATE_LIMIT_PER_MINUTE: int = 30
    REDIS_URL: str | None = None
    REDIS_KEY_PREFIX: str = "medistock:"

    # Optional External LLM (Gemini API)
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-flash-latest"

    # Forecasting & Risk Thresholds (configurable via Settings)
    CRITICAL_DAYS_THRESHOLD: int = 7
    HIGH_DAYS_THRESHOLD: int = 14
    MEDIUM_DAYS_THRESHOLD: int = 30
    MIN_SHELF_LIFE_AFTER_TRANSIT_DAYS: int = 14
    EXPIRY_WINDOW_URGENT_DAYS: int = 7
    EXPIRY_WINDOW_SOON_DAYS: int = 30
    EXPIRY_WINDOW_WATCH_DAYS: int = 60

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
