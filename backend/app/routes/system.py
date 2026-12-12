"""System status and health routes."""

from fastapi import APIRouter
from ..config import get_settings
from ..database import db_manager
from ..services.gemini_service import GeminiAIService

router = APIRouter(prefix="/api/system", tags=["System"])


@router.get("/status")
async def get_system_status():
    settings = get_settings()
    ai = GeminiAIService()
    is_demo = settings.demo_mode or db_manager.mode != "mongodb" or ai.ai_mode != "gemini"
    return {
        "app_name": settings.app_name,
        "version": settings.app_version,
        "demo_mode": is_demo,
        "database_mode": db_manager.mode,
        "database_detail": db_manager.connection_detail,
        "ai_mode": ai.ai_mode,
        "gemini_model": settings.gemini_model,
        "supported_languages": ["en", "ta"],
        "max_silence_retries": settings.max_silence_retries,
        "silence_timeout_seconds": settings.silence_timeout_seconds,
    }
