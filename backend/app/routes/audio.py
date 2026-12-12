"""Permitted audio sample upload & playback routes."""

from pathlib import Path
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from ..config import get_settings
from ..database import db_manager
from ..models.schemas import Language
from ..services.speech_service import save_permitted_audio_sample

router = APIRouter(prefix="/api/audio", tags=["Audio Samples"])


@router.get("")
async def list_permitted_audio():
    docs = (
        await db_manager.collection("audio_samples")
        .find({"consent_permitted": True})
        .sort("created_at", -1)
        .to_list(200)
    )
    return docs


@router.post("/upload")
async def upload_audio_sample(
    call_id: str = Form(...),
    customer_id: str | None = Form(default=None),
    consent_permitted: bool = Form(...),
    language: Language = Form(default=Language.EN),
    duration_ms: int = Form(default=0),
    transcript_excerpt: str = Form(default=""),
    file: UploadFile = File(...),
):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty audio payload")

    metadata = await save_permitted_audio_sample(
        call_id=call_id,
        customer_id=customer_id,
        consent_permitted=consent_permitted,
        language=language,
        content=content,
        mime_type=file.content_type or "audio/webm",
        original_filename=file.filename or "recording.webm",
        duration_ms=duration_ms,
        transcript_excerpt=transcript_excerpt,
    )
    return metadata


@router.get("/{sample_id}")
async def get_audio_sample(sample_id: str):
    doc = await db_manager.collection("audio_samples").find_one({"id": sample_id})
    if not doc or not doc.get("consent_permitted"):
        raise HTTPException(status_code=404, detail="Permitted audio sample not found")

    settings = get_settings()
    file_path = Path(settings.audio_storage_dir) / doc["filename"]
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Audio file missing on disk")

    return FileResponse(
        path=str(file_path),
        media_type=doc.get("mime_type", "audio/wav"),
        filename=doc["filename"],
    )
