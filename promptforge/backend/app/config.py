from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PromptForge API"
    app_version: str = "1.0.0"
    environment: Literal["development", "staging", "production"] = "development"

    llm_provider: Literal["gemini", "openai", "groq"] = "gemini"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"

    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    rate_limit_per_minute: int = Field(default=15, ge=1, le=300)
    rate_limit_per_day: int = Field(default=40, ge=1, le=10000)
    max_input_chars: int = Field(default=4000, ge=200, le=20000)
    request_timeout_seconds: float = Field(default=45.0, ge=5.0, le=120.0)

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    def active_model_name(self) -> str:
        mapping = {
            "gemini": self.gemini_model,
            "openai": self.openai_model,
            "groq": self.groq_model,
        }
        return mapping[self.llm_provider]

    def has_active_api_key(self) -> bool:
        mapping = {
            "gemini": self.gemini_api_key.strip() not in ("", "your_gemini_api_key_here"),
            "openai": bool(self.openai_api_key.strip()),
            "groq": bool(self.groq_api_key.strip()),
        }
        return mapping[self.llm_provider]


@lru_cache
def get_settings() -> Settings:
    return Settings()
