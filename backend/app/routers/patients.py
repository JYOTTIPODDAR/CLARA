
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_current_caregiver
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.schemas.patient import (
    PatientCreate,
    PatientUpdate,
    PatientResponse,
)
from app.security import hash_password


router = APIRouter(
    prefix="/patients",
    tags=["Patients"],
)


def get_owned_patient(
    patient_id: int,
    caregiver_id: int,
    db: Session,
) -> Patient:
    """Return a patient only if they belong to this caregiver."""

    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.caregiver_id == caregiver_id,
        )
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )

    return patient


@router.post(
    "/",
    response_model=PatientResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_patient(
    patient_data: PatientCreate,
    db: Session = Depends(get_db),
    current_caregiver: Caregiver = Depends(get_current_caregiver),
):
    email = str(patient_data.email).lower()

    existing_patient = (
        db.query(Patient)
        .filter(Patient.email == email)
        .first()
    )

    if existing_patient:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Patient email is already registered",
        )

    patient = Patient(
        caregiver_id=current_caregiver.id,
        name=patient_data.name,
        email=email,
        hashed_password=hash_password(patient_data.password),
        age=patient_data.age,
        language=patient_data.language,
        notes=patient_data.notes,
        is_active=1,
    )

    try:
        db.add(patient)
        db.commit()
        db.refresh(patient)
        return patient
    except Exception:
        db.rollback()
        raise


@router.get(
    "/",
    response_model=list[PatientResponse],
)
def list_patients(
    db: Session = Depends(get_db),
    current_caregiver: Caregiver = Depends(get_current_caregiver),
):
    return (
        db.query(Patient)
        .filter(Patient.caregiver_id == current_caregiver.id)
        .order_by(Patient.id.desc())
        .all()
    )


@router.get(
    "/{patient_id}",
    response_model=PatientResponse,
)
def get_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    current_caregiver: Caregiver = Depends(get_current_caregiver),
):
    return get_owned_patient(
        patient_id,
        current_caregiver.id,
        db,
    )


@router.put(
    "/{patient_id}",
    response_model=PatientResponse,
)
def update_patient(
    patient_id: int,
    patient_data: PatientUpdate,
    db: Session = Depends(get_db),
    current_caregiver: Caregiver = Depends(get_current_caregiver),
):
    patient = get_owned_patient(
        patient_id,
        current_caregiver.id,
        db,
    )

    updates = patient_data.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one field to update",
        )

    if "email" in updates and updates["email"] is not None:
        updates["email"] = str(updates["email"]).lower()

        existing_patient = (
            db.query(Patient)
            .filter(
                Patient.email == updates["email"],
                Patient.id != patient.id,
            )
            .first()
        )

        if existing_patient:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email is already registered",
            )

    if "is_active" in updates and updates["is_active"] is not None:
        updates["is_active"] = int(updates["is_active"])

    for field, value in updates.items():
        setattr(patient, field, value)

    try:
        db.commit()
        db.refresh(patient)
        return patient
    except Exception:
        db.rollback()
        raise


@router.delete(
    "/{patient_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    current_caregiver: Caregiver = Depends(get_current_caregiver),
):
    patient = get_owned_patient(
        patient_id,
        current_caregiver.id,
        db,
    )

    try:
        db.delete(patient)
        db.commit()
    except Exception:
        db.rollback()
        raise

    return None
    