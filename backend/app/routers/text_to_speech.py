
from pathlib import Path
import tempfile
import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from AI_ML.text_to_speech.model import generate_speech

router = APIRouter(
    prefix="/text-to-speech",
    tags=["Text to Speech"]
)


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1)
    language: str = Field(..., pattern="^(hi|en)$")


@router.get("/health")
def tts_health():
    return {
        "status": "success",
        "message": "TTS router is working"
    }


@router.post("/generate")
def generate_audio(request: TTSRequest):

    if not request.text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty"
        )

    temp_file = tempfile.NamedTemporaryFile(
        suffix=".wav",
        delete=False
    )
    output_path = temp_file.name
    temp_file.close()

    try:
        generate_speech(
            text=request.text,
            language=request.language,
            output_path=output_path
        )

        return FileResponse(
            path=output_path,
            media_type="audio/wav",
            filename="clara_response.wav",
            background=None
        )

    except Exception as e:
        if os.path.exists(output_path):
            os.remove(output_path)

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
