
from datetime import timedelta
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.user_session import UserSession
from app.schemas.caregiver import (
    CaregiverRegister,
    CaregiverResponse,
    CaregiverLogin,
    TokenResponse,
)
from app.security import (
    hash_password,
    verify_password,
    create_access_token,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


def create_user_session(
    db: Session,
    subject: str,
    expires_delta: timedelta | None,
) -> str:
    """Create a JWT and save its session record."""
    jti = str(uuid.uuid4())

    access_token = create_access_token(
        subject=subject,
        expires_delta=expires_delta,
        jti=jti,
    )

    db.add(
        UserSession(
            jti=jti,
            subject=subject,
            revoked=False,
        )
    )
    db.commit()

    return access_token


@router.post(
    "/register",
    response_model=CaregiverResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_caregiver(
    caregiver_data: CaregiverRegister,
    db: Session = Depends(get_db),
):
    email = str(caregiver_data.email).strip().lower()

    existing_caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.email == email)
        .first()
    )

    if existing_caregiver:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    new_caregiver = Caregiver(
        name=caregiver_data.name,
        email=email,
        hashed_password=hash_password(caregiver_data.password),
    )

    db.add(new_caregiver)
    db.commit()
    db.refresh(new_caregiver)

    return new_caregiver


@router.post("/login", response_model=TokenResponse)
def login_caregiver(
    login_data: CaregiverLogin,
    db: Session = Depends(get_db),
):
    email = str(login_data.email).strip().lower()

    caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.email == email)
        .first()
    )

    if (
        not caregiver
        or not verify_password(
            login_data.password,
            caregiver.hashed_password,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not caregiver.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Caregiver account is inactive",
        )

    access_token = create_user_session(
        db=db,
        subject=str(caregiver.id),
        expires_delta=timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        ),
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }


@router.post(
    "/patient-login",
    response_model=TokenResponse,
)
def login_patient(
    login_data: CaregiverLogin,
    db: Session = Depends(get_db),
):
    email = str(login_data.email).strip().lower()

    patient = (
        db.query(Patient)
        .filter(Patient.email == email)
        .first()
    )

    if (
        patient is None
        or not verify_password(
            login_data.password,
            patient.hashed_password,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid patient email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not patient.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient account is inactive",
        )

    access_token = create_user_session(
        db=db,
        subject=f"patient:{patient.id}",
        expires_delta=None,
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }


@router.post("/logout")
def logout(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    jti = payload["jti"]

    session = (
        db.query(UserSession)
        .filter(UserSession.jti == jti)
        .first()
    )

    if session is None or session.revoked:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is already invalid",
            headers={"WWW-Authenticate": "Bearer"},
        )

    session.revoked = True
    db.commit()

    return {"message": "Logged out successfully"}
