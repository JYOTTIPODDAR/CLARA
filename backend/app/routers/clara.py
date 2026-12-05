from __future__ import annotations

import sys
import tempfile
import logging
import base64

from pathlib import Path

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/clara",
    tags=["CLARA Voice Assistant"]
)

# Project root
PROJECT_ROOT = Path(__file__).resolve().parents[3]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

# AI/ML imports
from AI_ML.speech_to_text.whisper_stt import transcribe_audio
from AI_ML.speech_emotion.hima.hima_model import hima_emotion_model
from AI_ML.text_emotion.model import predict_emotion
from AI_ML.llm_response.model import generate_response
from AI_ML.text_to_speech.model import generate_speech


SUPPORTED_HIMA_LANGUAGES = {
    "as", "bn", "en", "gu", "hi", "kn",
    "ml", "mr", "or", "pa", "ta", "te"
}


@router.get("/health")
def clara_health():
    return {
        "status": "ready",
        "module": "CLARA Voice Assistant",
        "pipeline": [
            "Speech To Text",
            "Speech Emotion Recognition",
            "Text Emotion Recognition",
            "LLM Response Generation",
            "Text To Speech"
        ]
    }


@router.post("/chat")
async def clara_voice_chat(
    audio: UploadFile = File(...),
    language: str = Form("auto")
):
    if not audio.filename:
        raise HTTPException(400, "Audio filename missing")

    if Path(audio.filename).suffix.lower() != ".wav":
        raise HTTPException(400, "Please upload a WAV audio file.")

    if language not in ["hi", "en", "auto"]:
        raise HTTPException(400, "Language must be hi, en or auto.")

    audio_bytes = await audio.read()

    if not audio_bytes:
        raise HTTPException(400, "Audio file is empty")

    if len(audio_bytes) > 20 * 1024 * 1024:
        raise HTTPException(413, "Maximum audio size is 20 MB")

    input_path = None
    output_path = None

    try:
        # Save uploaded audio
        with tempfile.NamedTemporaryFile(
            suffix=".wav",
            delete=False
        ) as temp_audio:
            temp_audio.write(audio_bytes)
            input_path = Path(temp_audio.name)

        # 1. Speech To Text
        stt_result = await run_in_threadpool(
            transcribe_audio,
            str(input_path),
            None if language == "auto" else language
        )

        transcript = stt_result.get("transcript", "").strip()

        if not transcript:
            raise HTTPException(
                422,
                "Could not understand the uploaded speech."
            )

        detected_language = stt_result.get(
            "detected_language", "hi"
        )

        # 2. Speech Emotion Recognition
        # Hima does not support "auto".
        # Use Whisper's detected language instead.

        hima_language = (
            detected_language
            if detected_language in SUPPORTED_HIMA_LANGUAGES
            else "hi"
        )

        try:
            voice_emotion = await run_in_threadpool(
                hima_emotion_model.predict,
                audio_path=input_path,
                language=hima_language,
                style=None
            )

        except Exception:
            logger.exception("Hima emotion recognition failed")

            voice_emotion = {
                "emotion": None,
                "note": "Voice emotion recognition unavailable"
            }

        # 3. Text Emotion Recognition
        text_emotion = await run_in_threadpool(
            predict_emotion,
            transcript
        )

        # 4. Select final emotion
        final_emotion = (
            voice_emotion.get("emotion")
            or text_emotion.get("predicted_emotion")
            or "neutral"
        )

        # 5. LLM Response Generation
        llm_language = (
            detected_language
            if detected_language in ["hi", "en"]
            else "hi"
        )

        llm_result = await run_in_threadpool(
            generate_response,
            user_message=transcript,
            emotion=final_emotion,
            language=llm_language,
            conversation_history=None
        )

        response_text = llm_result.get("response", "").strip()

        if not response_text:
            raise RuntimeError("CLARA response generation failed.")

        # 6. Text To Speech
        # XTTS supports Hindi and English.
        tts_language = (
            detected_language
            if detected_language in ["hi", "en"]
            else "hi"
        )

        with tempfile.NamedTemporaryFile(
            suffix=".wav",
            delete=False
        ) as temp_output:
            output_path = Path(temp_output.name)

        await run_in_threadpool(
            generate_speech,
            text=response_text,
            language=tts_language,
            output_path=str(output_path)
        )

        if not output_path.exists() or output_path.stat().st_size == 0:
            raise RuntimeError("TTS audio was not generated.")

        # 7. Convert generated audio to Base64
        audio_base64 = base64.b64encode(
            output_path.read_bytes()
        ).decode("utf-8")

        return {
            "success": True,
            "transcript": transcript,
            "detected_language": detected_language,
            "voice_emotion": voice_emotion,
            "text_emotion": text_emotion,
            "final_emotion": final_emotion,
            "clara_response": response_text,
            "tts_language": tts_language,
            "audio_format": "wav",
            "audio_base64": audio_base64
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("CLARA voice pipeline failed")

        raise HTTPException(
            500,
            "CLARA voice processing failed. Check backend logs."
        )

    finally:
        if input_path and input_path.exists():
            input_path.unlink(missing_ok=True)

        if output_path and output_path.exists():
            output_path.unlink(missing_ok=True)

        await audio.close()
