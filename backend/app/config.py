"""Application configuration using environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_name: str = "Grownest AI Voice Agent"
    app_version: str = "1.0.0"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db_name: str = "grownest_voice_agent"

    demo_mode: bool = False
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    max_silence_retries: int = 3
    silence_timeout_seconds: int = 10
    audio_storage_dir: str = str(BASE_DIR / "data" / "audio_samples")
    demo_db_path: str = str(BASE_DIR / "data" / "demo_db.json")

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def has_gemini_key(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip() and not self.demo_mode)


@lru_cache
def get_settings() -> Settings:
    return Settings()
