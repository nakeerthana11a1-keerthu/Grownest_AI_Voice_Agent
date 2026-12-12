"""Speech metadata, consent validation, and permitted audio sample storage."""

from __future__ import annotations

import math
import struct
import uuid
import wave
from pathlib import Path
from typing import Optional
from fastapi import HTTPException

from ..config import get_settings
from ..database import db_manager
from ..models.schemas import AudioSampleMetadata, Language, utc_now


def ensure_audio_dir() -> Path:
    settings = get_settings()
    path = Path(settings.audio_storage_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path


def generate_demo_wav(filename: str, duration_sec: float = 1.2, freq: float = 440.0) -> Path:
    """Create a small valid WAV tone sample for seeded permitted demo audio playback."""
    audio_dir = ensure_audio_dir()
    file_path = audio_dir / filename
    if file_path.exists():
        return file_path

    sample_rate = 16000
    num_samples = int(sample_rate * duration_sec)
    with wave.open(str(file_path), "w") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(sample_rate)
        frames = bytearray()
        for i in range(num_samples):
            # Gentle two-tone chime envelope
            t = i / sample_rate
            f = freq if t < duration_sec / 2 else freq * 1.25
            env = min(1.0, t * 8) * min(1.0, (duration_sec - t) * 8)
            val = int(9000 * env * math.sin(2 * math.pi * f * t))
            frames.extend(struct.pack("<h", val))
        wav_file.writeframes(bytes(frames))
    return file_path


async def save_permitted_audio_sample(
    call_id: str,
    customer_id: Optional[str],
    consent_permitted: bool,
    language: Language,
    content: bytes,
    mime_type: str,
    original_filename: str,
    duration_ms: int = 0,
    transcript_excerpt: str = "",
) -> AudioSampleMetadata:
    """Persist an audio clip ONLY when explicit customer consent is granted."""
    if not consent_permitted:
        raise HTTPException(
            status_code=403,
            detail="Audio sample rejected: customer audio recording consent is not permitted.",
        )

    audio_dir = ensure_audio_dir()
    sample_id = f"aud_{uuid.uuid4().hex[:10]}"
    ext = Path(original_filename).suffix.lower() or ".webm"
    if ext not in {".webm", ".wav", ".ogg", ".mp3", ".m4a"}:
        ext = ".webm"
    stored_filename = f"{sample_id}{ext}"
    file_path = audio_dir / stored_filename
    file_path.write_bytes(content)

    metadata = AudioSampleMetadata(
        id=sample_id,
        call_id=call_id,
        customer_id=customer_id,
        consent_permitted=True,
        language=language,
        duration_ms=duration_ms,
        mime_type=mime_type or "audio/webm",
        filename=stored_filename,
        url=f"/api/audio/{sample_id}",
        transcript_excerpt=transcript_excerpt[:240],
        created_at=utc_now(),
    )

    doc = metadata.model_dump(mode="json")
    doc["_id"] = sample_id
    await db_manager.collection("audio_samples").insert_one(doc)
    await db_manager.collection("calls").update_one(
        {"id": call_id},
        {"$push": {"permitted_audio_samples": doc}},
    )
    return metadata
