
import os
import sys
import shutil

# FFmpeg DLL handling only for Windows.
_ffmpeg_dll_handle = None

if sys.platform == "win32":
    _ffmpeg_path = shutil.which("ffmpeg")

    if _ffmpeg_path and hasattr(os, "add_dll_directory"):
        _ffmpeg_dll_handle = os.add_dll_directory(
            os.path.dirname(_ffmpeg_path)
        )

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from app import models
from app.database import Base, engine

from app.routers.auth import router as auth_router
from app.routers.profile import router as profile_router
from app.routers.patients import router as patients_router
from app.routers.schedule import router as schedule_router
from app.routers.memory import router as memory_router
from app.routers.conversations import router as conversations_router
from app.routers.alerts import router as alerts_router
from app.routers.voice import router as voice_router
from app.routers.voice_settings import router as voice_settings_router
from app.routers import emotion_analytics
from app.routers.daily_reports import router as daily_reports_router
from app.routers.medical_reports import router as medical_reports_router
from app.routers.speech_emotion import router as speech_emotion_router
from app.routers.speech_to_text import router as speech_to_text_router
from app.routers.text_emotion import router as text_emotion_router
from app.routers.text_to_speech import router as text_to_speech_router
from app.routers.llm_response import router as llm_response_router
from app.routers.clara import router as clara_router


# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="CLARA API",
    description="AI Emotion-Aware Dementia Care Companion",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(patients_router)
app.include_router(schedule_router)
app.include_router(memory_router)
app.include_router(conversations_router)
app.include_router(alerts_router)
app.include_router(voice_router)
app.include_router(voice_settings_router)
app.include_router(emotion_analytics.router)
app.include_router(daily_reports_router)
app.include_router(medical_reports_router)
app.include_router(speech_emotion_router)
app.include_router(speech_to_text_router)
app.include_router(text_emotion_router)
app.include_router(text_to_speech_router)
app.include_router(llm_response_router)
app.include_router(clara_router)


def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )

    schema.setdefault("components", {}).setdefault(
        "securitySchemes", {}
    )["BearerAuth"] = {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT",
    }

    caregiver_path = schema.get("paths", {}).get("/caregiver/me")

    if caregiver_path and "get" in caregiver_path:
        caregiver_path["get"]["security"] = [
            {"BearerAuth": []}
        ]

    app.openapi_schema = schema
    return app.openapi_schema


app.openapi = custom_openapi


@app.get("/", tags=["Health"])
def home():
    return {
        "message": "Welcome to CLARA Backend!",
        "status": "running",
    }


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "message": "CLARA backend is running!",
    }
