
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.sql import func

from app.database import Base


class PatientVoiceSetting(Base):
    __tablename__ = "patient_voice_settings"

    __table_args__ = (
        CheckConstraint(
            "voice_mode IN ('preset', 'custom')",
            name="check_patient_voice_mode",
        ),
        CheckConstraint(
            "speed >= 0.7 AND speed <= 1.3",
            name="check_patient_voice_speed",
        ),
        CheckConstraint(
            "pitch >= 0.8 AND pitch <= 1.2",
            name="check_patient_voice_pitch",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    # One voice configuration per patient.
    patient_id = Column(
        Integer,
        ForeignKey("patients.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )

    # preset = ready-made TTS voice
    # custom = authorized family voice clone
    voice_mode = Column(
        String(20),
        nullable=False,
        default="preset",
    )

    preset_voice_id = Column(
        String(100),
        nullable=False,
        default="indian_female_1",
    )

    # Optional custom recording associated with this setting.
    voice_profile_id = Column(
        Integer,
        ForeignKey("voice_profiles.id", ondelete="SET NULL"),
        nullable=True,
        unique=True,
    )

    language = Column(
        String(30),
        nullable=False,
        default="hi",
    )

    speed = Column(
        Float,
        nullable=False,
        default=0.95,
    )

    pitch = Column(
        Float,
        nullable=False,
        default=1.0,
    )

    speaking_style = Column(
        String(30),
        nullable=False,
        default="calm",
    )

    is_enabled = Column(
        Boolean,
        nullable=False,
        default=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
