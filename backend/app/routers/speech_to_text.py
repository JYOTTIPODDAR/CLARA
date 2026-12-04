
from __future__ import annotations

import sys
import tempfile
import logging

from pathlib import Path

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/speech-to-text",
    tags=["Speech To Text"]
)

# Project root
PROJECT_ROOT = Path(__file__).resolve().parents[3]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from AI_ML.speech_to_text.whisper_stt import transcribe_audio


@router.get("/health")
def stt_health():
    return {
        "status": "ready",
        "module": "CLARA Speech To Text",
        "model": "Faster Whisper Small",
        "languages": ["Hindi", "English", "Hinglish"]
    }


@router.post(
    "/transcribe",
    responses={
        500: {"description": "Speech transcription failed. Check backend logs."}
    },
)
async def speech_to_text(
    audio: UploadFile = File(...),
    language: str = Form("auto")
):

    if not audio.filename:
        raise HTTPException(400, "Audio filename missing")

    if language not in ["hi", "en", "auto"]:
        raise HTTPException(
            400,
            "Language must be hi, en or auto"
        )

    allowed_extensions = [".wav", ".mp3", ".m4a", ".ogg", ".webm"]

    extension = Path(audio.filename).suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            400,
            "Unsupported audio format"
        )

    audio_bytes = await audio.read()

    if not audio_bytes:
        raise HTTPException(400, "Empty audio file")

    if len(audio_bytes) > 20 * 1024 * 1024:
        raise HTTPException(413, "Maximum audio size is 20 MB")

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            suffix=extension,
            delete=False
        ) as temp_audio:

            temp_audio.write(audio_bytes)
            temp_path = Path(temp_audio.name)

        result = await run_in_threadpool(
            transcribe_audio,
            str(temp_path),
            None if language == "auto" else language
        )

        return {
            "success": True,
            "filename": audio.filename,
            "transcription": result
        }

    except Exception:
        logger.exception("STT transcription failed")
        raise HTTPException(
            500,
            "Speech transcription failed. Check backend logs."
        )

    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink(missing_ok=True)

        await audio.close()
