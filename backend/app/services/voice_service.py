import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.models.voice_profile import VoiceProfile


# Store uploaded recordings inside the backend.
# This directory must not be exposed as a public/static directory.
VOICE_STORAGE_DIR = (
    Path(__file__).resolve().parents[1]
    / "storage"
    / "voice_profiles"
)

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB

ALLOWED_EXTENSIONS = {
    ".wav",
    ".mp3",
    ".m4a",
}


def validate_audio_file(filename: str, content: bytes) -> str:
    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only WAV, MP3 and M4A audio files are allowed.",
        )

    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded audio file is empty.",
        )

    if extension == ".wav":
        valid_signature = (
            len(content) >= 12
            and content[:4] == b"RIFF"
            and content[8:12] == b"WAVE"
        )
        content_type = "audio/wav"

    elif extension == ".mp3":
        valid_signature = (
            content.startswith(b"ID3")
            or (
                len(content) >= 2
                and content[0] == 0xFF
                and (content[1] & 0xE0) == 0xE0
            )
        )
        content_type = "audio/mpeg"

    else:
        valid_signature = (
            len(content) >= 12
            and content[4:8] == b"ftyp"
        )
        content_type = "audio/mp4"

    if not valid_signature:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file does not appear to be a valid audio file.",
        )

    return content_type


async def read_and_validate_audio(file: UploadFile):
    original_filename = Path(file.filename or "").name

    if not original_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid filename is required.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio file must not exceed 20 MB.",
        )

    content_type = validate_audio_file(
        original_filename,
        content,
    )

    return original_filename, content, content_type


def save_voice_file(content: bytes, extension: str) -> tuple[str, str]:
    VOICE_STORAGE_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    stored_filename = f"{uuid.uuid4().hex}{extension}"
    file_path = VOICE_STORAGE_DIR / stored_filename

    try:
        with file_path.open("xb") as audio_file:
            audio_file.write(content)

    except OSError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save the voice recording.",
        ) from exc

    return stored_filename, str(file_path)


def delete_voice_file(file_path: str) -> None:
    storage_root = VOICE_STORAGE_DIR.resolve()
    target_path = Path(file_path).resolve()

    # Prevent deleting files outside the voice storage directory.
    if not target_path.is_relative_to(storage_root):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid voice file path.",
        )

    try:
        if target_path.exists():
            target_path.unlink()

    except OSError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete the voice recording.",
        ) from exc


def serialize_voice_profile(profile: VoiceProfile) -> dict:
    return {
        "id": profile.id,
        "patient_id": profile.patient_id,
        "original_filename": profile.original_filename,
        "content_type": profile.content_type,
        "file_size": profile.file_size,
        "created_at": (
            profile.created_at.isoformat()
            if profile.created_at
            else None
        ),
    }