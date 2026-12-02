
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.dependencies import (
    get_db,
    get_current_caregiver,
    get_current_patient,
)
from app.models.patient import Patient
from app.models.voice_profile import VoiceProfile
from app.models.patient_voice_setting import PatientVoiceSetting
from app.models.voice_consent import VoiceConsent


router = APIRouter(prefix="/voice", tags=["Voice Settings"])


# Available preset voice options
VOICE_PRESETS = [
    {
        "id": "indian_female_1",
        "name": "Indian Female 1",
        "language": ["hi", "en", "hinglish"],
        "description": "Soft and gentle female voice",
    },
    {
        "id": "indian_male_1",
        "name": "Indian Male 1",
        "language": ["hi", "en", "hinglish"],
        "description": "Calm male voice",
    },
    {
        "id": "english_female_1",
        "name": "English Female 1",
        "language": ["en"],
        "description": "Friendly English voice",
    },
    {
        "id": "english_male_1",
        "name": "English Male 1",
        "language": ["en"],
        "description": "Clear English voice",
    },
]


class VoiceSettingsUpdate(BaseModel):
    voice_mode: str = Field(default="preset")
    preset_voice_id: str = Field(default="indian_female_1")
    language: str = Field(default="hi")
    speed: float = Field(default=0.95, ge=0.7, le=1.3)
    pitch: float = Field(default=1.0, ge=0.8, le=1.2)
    speaking_style: str = Field(default="calm")
    is_enabled: bool = Field(default=True)


def verify_patient_ownership(patient_id, caregiver, db):
    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.caregiver_id == caregiver.id,
            Patient.is_active == 1,
        )
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found or access denied.",
        )

    return patient


def serialize_settings(settings):
    return {
        "id": settings.id,
        "patient_id": settings.patient_id,
        "voice_mode": settings.voice_mode,
        "preset_voice_id": settings.preset_voice_id,
        "voice_profile_id": settings.voice_profile_id,
        "language": settings.language,
        "speed": settings.speed,
        "pitch": settings.pitch,
        "speaking_style": settings.speaking_style,
        "is_enabled": settings.is_enabled,
        "created_at": (
            settings.created_at.isoformat()
            if settings.created_at else None
        ),
        "updated_at": (
            settings.updated_at.isoformat()
            if settings.updated_at else None
        ),
    }


def get_default_voice_settings(patient_id):
    return {
        "patient_id": patient_id,
        "voice_mode": "preset",
        "preset_voice_id": "indian_female_1",
        "voice_profile_id": None,
        "language": "hi",
        "speed": 0.95,
        "pitch": 1.0,
        "speaking_style": "calm",
        "is_enabled": True,
    }


@router.get("/presets")
def get_voice_presets():
    return {
        "total": len(VOICE_PRESETS),
        "presets": VOICE_PRESETS,
    }


# =====================================================
# PATIENT SELF-ACCESS: GET OWN VOICE SETTINGS
# Keep this route BEFORE /patients/{patient_id}/settings
# =====================================================

@router.get("/patients/me/settings")
def get_my_voice_settings(
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    settings = (
        db.query(PatientVoiceSetting)
        .filter(
            PatientVoiceSetting.patient_id == current_patient.id
        )
        .first()
    )

    if settings is None:
        return get_default_voice_settings(current_patient.id)

    return serialize_settings(settings)


# =====================================================
# CAREGIVER: GET PATIENT VOICE SETTINGS
# =====================================================

@router.get("/patients/{patient_id}/settings")
def get_patient_voice_settings(
    patient_id: int,
    caregiver=Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):
    verify_patient_ownership(patient_id, caregiver, db)

    settings = (
        db.query(PatientVoiceSetting)
        .filter(PatientVoiceSetting.patient_id == patient_id)
        .first()
    )

    if settings is None:
        return get_default_voice_settings(patient_id)

    return serialize_settings(settings)


# =====================================================
# CAREGIVER: UPDATE PATIENT VOICE SETTINGS
# =====================================================

@router.put("/patients/{patient_id}/settings")
def update_patient_voice_settings(
    patient_id: int,
    data: VoiceSettingsUpdate,
    caregiver=Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):
    verify_patient_ownership(patient_id, caregiver, db)

    # Validate voice mode
    if data.voice_mode not in ["preset", "custom"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="voice_mode must be preset or custom.",
        )

    # Validate language
    if data.language not in ["hi", "en", "hinglish"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported language.",
        )

    # Validate speaking style
    if data.speaking_style not in ["calm", "friendly", "gentle"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported speaking style.",
        )

    # Find selected preset
    preset = next(
        (
            item for item in VOICE_PRESETS
            if item["id"] == data.preset_voice_id
        ),
        None,
    )

    # Validate preset mode
    if data.voice_mode == "preset":

        if preset is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid preset voice ID.",
            )

        if data.language not in preset["language"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected preset does not support this language.",
            )

    # Find existing settings
    settings = (
        db.query(PatientVoiceSetting)
        .filter(PatientVoiceSetting.patient_id == patient_id)
        .first()
    )

    voice_profile_id = None

    # CUSTOM VOICE VALIDATION
    if data.voice_mode == "custom":

        # Step 1: Check whether voice profile exists
        profile = (
            db.query(VoiceProfile)
            .filter(VoiceProfile.patient_id == patient_id)
            .first()
        )

        if profile is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Upload a family voice profile before selecting custom mode.",
            )

        # Step 2: Check consent in database
        consent = (
            db.query(VoiceConsent)
            .filter(
                VoiceConsent.voice_profile_id == profile.id,
                VoiceConsent.consent_confirmed.is_(True),
            )
            .first()
        )

        if consent is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Valid voice consent is required before enabling custom voice.",
            )

        # Consent verified
        voice_profile_id = profile.id

    # Create settings if they do not exist
    if settings is None:
        settings = PatientVoiceSetting(
            patient_id=patient_id,
        )
        db.add(settings)

    # Update settings
    settings.voice_mode = data.voice_mode
    settings.preset_voice_id = data.preset_voice_id
    settings.voice_profile_id = voice_profile_id
    settings.language = data.language
    settings.speed = data.speed
    settings.pitch = data.pitch
    settings.speaking_style = data.speaking_style
    settings.is_enabled = data.is_enabled

    try:
        db.commit()
        db.refresh(settings)

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save patient voice settings.",
        )

    return {
        "message": "Patient voice settings updated successfully.",
        "settings": serialize_settings(settings),
    }
