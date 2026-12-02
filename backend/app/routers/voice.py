
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    Body,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.dependencies import (
    get_db,
    get_current_caregiver,
    get_current_patient,
)
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.voice_profile import VoiceProfile
from app.models.voice_consent import VoiceConsent
from app.models.patient_voice_setting import PatientVoiceSetting

from app.services.voice_service import (
    VOICE_STORAGE_DIR,
    read_and_validate_audio,
    save_voice_file,
    delete_voice_file,
    serialize_voice_profile,
)


router = APIRouter(
    prefix="/voice",
    tags=["Voice Profiles"],
)


ALLOWED_RELATIONSHIPS = {
    "son",
    "daughter",
    "spouse",
    "parent",
    "sibling",
    "other",
}

CONSENT_VERSION = "1.0"

DEFAULT_VOICE_SETTINGS = {
    "voice_mode": "preset",
    "preset_voice_id": "indian_female_1",
    "language": "hi",
    "speed": 0.95,
    "pitch": 1.0,
    "speaking_style": "calm",
    "is_enabled": True,
}

ALLOWED_LANGUAGES = {"hi", "en", "hinglish"}
ALLOWED_SPEAKING_STYLES = {"calm", "friendly", "gentle"}


# ==================================================
# COMMON HELPERS
# ==================================================

def get_caregiver_patient(
    patient_id: int,
    caregiver: Caregiver,
    db: Session,
) -> Patient:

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


def get_profile_consent(
    profile_id: int,
    db: Session,
):
    return (
        db.query(VoiceConsent)
        .filter(
            VoiceConsent.voice_profile_id == profile_id
        )
        .first()
    )


# ==================================================
# VOICE SETTINGS HELPERS
# ==================================================

def get_patient_voice_settings(
    patient_id: int,
    db: Session,
):
    return (
        db.query(PatientVoiceSetting)
        .filter(
            PatientVoiceSetting.patient_id == patient_id
        )
        .first()
    )


def serialize_voice_settings(settings):

    if settings is None:
        return DEFAULT_VOICE_SETTINGS.copy()

    return {
        "voice_mode": settings.voice_mode,
        "preset_voice_id": settings.preset_voice_id,
        "language": settings.language,
        "speed": settings.speed,
        "pitch": settings.pitch,
        "speaking_style": settings.speaking_style,
        "is_enabled": settings.is_enabled,
    }


def validate_voice_settings(data: dict):

    settings = {
        **DEFAULT_VOICE_SETTINGS,
        **data,
    }

    if settings["voice_mode"] not in {"preset", "custom"}:
        raise HTTPException(
            status_code=400,
            detail="Invalid voice mode.",
        )

    if (
        not isinstance(settings["preset_voice_id"], str)
        or not settings["preset_voice_id"].strip()
    ):
        raise HTTPException(
            status_code=400,
            detail="A valid preset voice ID is required.",
        )

    if settings["language"] not in ALLOWED_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail="Invalid voice language.",
        )

    if settings["speaking_style"] not in ALLOWED_SPEAKING_STYLES:
        raise HTTPException(
            status_code=400,
            detail="Invalid speaking style.",
        )

    if isinstance(settings["speed"], bool):
        raise HTTPException(
            status_code=400,
            detail="Invalid speaking speed.",
        )

    if isinstance(settings["pitch"], bool):
        raise HTTPException(
            status_code=400,
            detail="Invalid voice pitch.",
        )

    try:
        settings["speed"] = float(settings["speed"])
        settings["pitch"] = float(settings["pitch"])

    except (ValueError, TypeError):
        raise HTTPException(
            status_code=400,
            detail="Speed and pitch must be numeric.",
        )

    if not 0.7 <= settings["speed"] <= 1.3:
        raise HTTPException(
            status_code=400,
            detail="Speaking speed must be between 0.7 and 1.3.",
        )

    if not 0.8 <= settings["pitch"] <= 1.2:
        raise HTTPException(
            status_code=400,
            detail="Voice pitch must be between 0.8 and 1.2.",
        )

    if not isinstance(settings["is_enabled"], bool):
        raise HTTPException(
            status_code=400,
            detail="is_enabled must be a boolean.",
        )

    return settings


# ==================================================
# PATIENT: GET OWN VOICE SETTINGS
# IMPORTANT: KEEP THIS ROUTE ABOVE DYNAMIC PATIENT_ID ROUTES
# ==================================================

@router.get("/patients/me/settings")
def get_current_patient_voice_settings(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):

    settings = get_patient_voice_settings(
        patient.id,
        db,
    )

    return {
        "settings": serialize_voice_settings(settings)
    }


# ==================================================
# CAREGIVER: GET VOICE SETTINGS
# ==================================================

@router.get("/patients/{patient_id}/settings")
def get_caregiver_voice_settings(
    patient_id: int,
    caregiver: Caregiver = Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):

    get_caregiver_patient(
        patient_id,
        caregiver,
        db,
    )

    settings = get_patient_voice_settings(
        patient_id,
        db,
    )

    return serialize_voice_settings(settings)


# ==================================================
# CAREGIVER: SAVE VOICE SETTINGS
# ==================================================

@router.put("/patients/{patient_id}/settings")
def save_caregiver_voice_settings(
    patient_id: int,
    settings_data: dict = Body(...),
    caregiver: Caregiver = Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):

    get_caregiver_patient(
        patient_id,
        caregiver,
        db,
    )

    settings_data = validate_voice_settings(
        settings_data
    )

    settings = get_patient_voice_settings(
        patient_id,
        db,
    )

    profile = None

    # Validate custom voice and consent.
    if settings_data["voice_mode"] == "custom":

        profile = (
            db.query(VoiceProfile)
            .filter(
                VoiceProfile.patient_id == patient_id
            )
            .first()
        )

        if profile is None:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Upload a voice profile before "
                    "selecting custom voice."
                ),
            )

        consent = get_profile_consent(
            profile.id,
            db,
        )

        if consent is None or not consent.consent_confirmed:
            raise HTTPException(
                status_code=403,
                detail="Confirmed voice consent is required.",
            )

    try:

        if settings is None:

            settings = PatientVoiceSetting(
                patient_id=patient_id,
                **settings_data,
            )

            db.add(settings)

        else:

            for key, value in settings_data.items():
                setattr(settings, key, value)

        if profile is not None:
            settings.voice_profile_id = profile.id

        elif settings_data["voice_mode"] == "preset":
            settings.voice_profile_id = None

        db.commit()
        db.refresh(settings)

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to save patient voice settings.",
        )

    return {
        "settings": serialize_voice_settings(settings),
        "message": "Voice settings saved successfully.",
    }


# ==================================================
# UPLOAD VOICE PROFILE
# ==================================================

@router.post(
    "/patients/{patient_id}/profile",
    status_code=status.HTTP_201_CREATED,
)
async def upload_voice_profile(
    patient_id: int,
    file: UploadFile = File(...),
    consent_confirmed: bool = Form(...),
    speaker_relationship: str = Form(...),
    caregiver: Caregiver = Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):

    get_caregiver_patient(
        patient_id,
        caregiver,
        db,
    )

    if consent_confirmed is not True:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit family speaker consent is required.",
        )

    speaker_relationship = speaker_relationship.strip().lower()

    if speaker_relationship not in ALLOWED_RELATIONSHIPS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid speaker relationship.",
        )

    existing_profile = (
        db.query(VoiceProfile)
        .filter(
            VoiceProfile.patient_id == patient_id
        )
        .first()
    )

    if existing_profile:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A voice profile already exists for this patient. "
                "Delete it before uploading another recording."
            ),
        )

    original_filename, content, content_type = (
        await read_and_validate_audio(file)
    )

    extension = Path(original_filename).suffix.lower()

    stored_filename, file_path = save_voice_file(
        content,
        extension,
    )

    profile = VoiceProfile(
        patient_id=patient_id,
        original_filename=original_filename,
        stored_filename=stored_filename,
        file_path=file_path,
        content_type=content_type,
        file_size=len(content),
    )

    try:

        db.add(profile)
        db.flush()

        consent = VoiceConsent(
            voice_profile_id=profile.id,
            speaker_relationship=speaker_relationship,
            consent_confirmed=True,
            consent_version=CONSENT_VERSION,
        )

        db.add(consent)

        db.commit()

        db.refresh(profile)
        db.refresh(consent)

    except Exception:

        db.rollback()
        delete_voice_file(file_path)

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=(
                "Unable to save voice profile "
                "and consent information."
            ),
        )

    return {
        "message": (
            "Voice profile uploaded and consent "
            "recorded successfully."
        ),
        "voice_profile": serialize_voice_profile(profile),
        "consent": {
            "speaker_relationship": consent.speaker_relationship,
            "consent_confirmed": consent.consent_confirmed,
            "consent_version": consent.consent_version,
            "consent_recorded_at": (
                consent.consent_recorded_at.isoformat()
                if consent.consent_recorded_at
                else None
            ),
        },
    }


# ==================================================
# GET VOICE PROFILE
# ==================================================

@router.get("/patients/{patient_id}/profile")
def get_voice_profile(
    patient_id: int,
    caregiver: Caregiver = Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):

    get_caregiver_patient(
        patient_id,
        caregiver,
        db,
    )

    profile = (
        db.query(VoiceProfile)
        .filter(
            VoiceProfile.patient_id == patient_id
        )
        .first()
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No voice profile found for this patient.",
        )

    consent = get_profile_consent(
        profile.id,
        db,
    )

    return {
        "voice_profile": serialize_voice_profile(profile),
        "consent": (
            {
                "speaker_relationship": consent.speaker_relationship,
                "consent_confirmed": consent.consent_confirmed,
                "consent_version": consent.consent_version,
                "consent_recorded_at": (
                    consent.consent_recorded_at.isoformat()
                    if consent.consent_recorded_at
                    else None
                ),
            }
            if consent
            else None
        ),
    }


# ==================================================
# PREVIEW VOICE PROFILE AUDIO
# ==================================================

@router.get("/patients/{patient_id}/profile/audio")
def preview_voice_profile(
    patient_id: int,
    caregiver: Caregiver = Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):

    get_caregiver_patient(
        patient_id,
        caregiver,
        db,
    )

    profile = (
        db.query(VoiceProfile)
        .filter(
            VoiceProfile.patient_id == patient_id
        )
        .first()
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No voice profile found for this patient.",
        )

    consent = get_profile_consent(
        profile.id,
        db,
    )

    if consent is None or not consent.consent_confirmed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verified consent is required to access this recording.",
        )

    file_path = Path(profile.file_path).resolve()
    storage_root = VOICE_STORAGE_DIR.resolve()

    if not file_path.is_relative_to(storage_root):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid voice profile storage path.",
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Voice recording file is missing.",
        )

    return FileResponse(
        path=file_path,
        media_type=profile.content_type,
        filename=profile.original_filename,
        content_disposition_type="inline",
    )


# ==================================================
# DELETE VOICE PROFILE
# ==================================================

@router.delete("/patients/{patient_id}/profile")
def delete_voice_profile(
    patient_id: int,
    caregiver: Caregiver = Depends(get_current_caregiver),
    db: Session = Depends(get_db),
):

    get_caregiver_patient(
        patient_id,
        caregiver,
        db,
    )

    profile = (
        db.query(VoiceProfile)
        .filter(
            VoiceProfile.patient_id == patient_id
        )
        .first()
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No voice profile found for this patient.",
        )

    file_path = profile.file_path

    try:

        settings = (
            db.query(PatientVoiceSetting)
            .filter(
                PatientVoiceSetting.voice_profile_id == profile.id
            )
            .first()
        )

        if settings:

            settings.voice_profile_id = None

            if settings.voice_mode == "custom":
                settings.voice_mode = "preset"
                settings.preset_voice_id = "indian_female_1"

        consent = get_profile_consent(
            profile.id,
            db,
        )

        if consent:
            db.delete(consent)

        db.delete(profile)

        db.commit()

    except Exception:

        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete voice profile.",
        )

    delete_voice_file(file_path)

    return {
        "message": (
            "Voice profile and associated consent "
            "record deleted successfully."
        ),
    }
