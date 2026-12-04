
from __future__ import annotations

import logging
import sys
import tempfile
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/speech-emotion",
    tags=["Speech Emotion Recognition"]
)

# Locate CLARA project root
PROJECT_ROOT = Path(__file__).resolve().parents[3]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from AI_ML.speech_emotion.hima.hima_model import hima_emotion_model


@router.get("/health")
def speech_emotion_health():
    return {
        "status": "ready",
        "module": "CLARA Speech Emotion Recognition",
        "supported_languages": ["Hindi", "English", "Hinglish"],
        "model": "Hima-ASR"
    }


@router.post("/analyze")
async def analyze_speech_emotion(
    audio: UploadFile = File(...),
    language: str = Form("auto"),
    style: str | None = Form(None)
):
    # Validate audio file
    if not audio.filename:
        raise HTTPException(
            status_code=400,
            detail="Audio filename is missing."
        )

    if Path(audio.filename).suffix.lower() != ".wav":
        raise HTTPException(
            status_code=400,
            detail="Please upload a WAV audio file."
        )

    if language not in ["hi", "en", "auto"]:
        raise HTTPException(
            status_code=400,
            detail="Language must be hi, en or auto."
        )

    audio_bytes = await audio.read()

    if not audio_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded audio is empty."
        )

    if len(audio_bytes) > 20 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Audio file must be smaller than 20 MB."
        )

    temp_path = None

    try:
        # Save uploaded audio temporarily
        with tempfile.NamedTemporaryFile(
            suffix=".wav",
            delete=False
        ) as temp_audio:

            temp_audio.write(audio_bytes)
            temp_path = Path(temp_audio.name)

        # Run model without blocking the async event loop
        result = await run_in_threadpool(
            hima_emotion_model.predict,
            audio_path=temp_path,
            language=language,
            style=style
        )

        return {
            "success": True,
            "filename": audio.filename,
            "language": language,
            "analysis": result
        }

    except FileNotFoundError as error:
        logger.exception("Audio/model file not found")
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception:
        logger.exception("Speech emotion analysis failed")
        raise HTTPException(
            status_code=500,
            detail="Speech emotion analysis failed. Check backend logs."
        )

    finally:
        # Delete temporary audio file
        if temp_path and temp_path.exists():
            temp_path.unlink(missing_ok=True)

        await audio.close()