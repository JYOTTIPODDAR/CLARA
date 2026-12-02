
from sqlalchemy import Boolean, Column, DateTime, Integer, String
from sqlalchemy.sql import func

from app.database import Base


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, index=True)

    # Unique ID associated with each JWT
    jti = Column(String(36), unique=True, nullable=False, index=True)

    # Examples: "12" for a caregiver, "patient:5" for a patient
    subject = Column(String(255), nullable=False, index=True)

    revoked = Column(Boolean, default=False, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
