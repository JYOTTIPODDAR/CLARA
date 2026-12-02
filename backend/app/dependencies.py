
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.user_session import UserSession
from app.security import decode_access_token


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_token_payload(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> dict:
    payload = decode_access_token(token)

    if not payload or not payload.get("sub") or not payload.get("jti"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    session = (
        db.query(UserSession)
        .filter(UserSession.jti == payload["jti"])
        .first()
    )

    if session is None or session.revoked:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is invalid or has been logged out",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if session.subject != payload["sub"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication session",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return payload


def get_current_caregiver(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
) -> Caregiver:
    subject = payload.get("sub")

    if not subject or subject.startswith("patient:"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Caregiver authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        caregiver_id = int(subject)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid caregiver token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    caregiver = (
        db.query(Caregiver)
        .filter(
            Caregiver.id == caregiver_id,
            Caregiver.is_active.is_(True),
        )
        .first()
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Caregiver account not found or inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return caregiver


def get_current_patient(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
) -> Patient:
    subject = payload.get("sub")

    if not isinstance(subject, str) or not subject.startswith("patient:"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Patient authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        patient_id = int(subject.split(":", 1)[1])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid patient token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.is_active == 1,
        )
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Patient account not found or inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return patient
