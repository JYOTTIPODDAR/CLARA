from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.sql import func

from app.database import Base


class VoiceConsent(Base):
    __tablename__ = "voice_consents"

    id = Column(Integer, primary_key=True, index=True)

    voice_profile_id = Column(
        Integer,
        ForeignKey("voice_profiles.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )

    speaker_relationship = Column(
        String(50),
        nullable=False,
    )

    consent_confirmed = Column(
        Boolean,
        nullable=False,
        default=False,
    )

    consent_version = Column(
        String(30),
        nullable=False,
        default="1.0",
    )

    consent_recorded_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )