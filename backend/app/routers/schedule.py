
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.schedule import Schedule
from app.schemas.schedule import (
    ScheduleCreate,
    ScheduleUpdate,
    ScheduleResponse,
)


router = APIRouter(tags=["Patient Schedule"])


def get_current_actor(
    payload: dict,
    db: Session,
):
    """Resolve the authenticated caregiver or patient from the JWT."""
    subject = payload.get("sub")

    if not isinstance(subject, str) or not subject:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
        )

    if subject.startswith("patient:"):
        try:
            patient_id = int(subject.split(":", 1)[1])
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid patient token",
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
            )

        return "patient", patient

    try:
        caregiver_id = int(subject)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid caregiver token",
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
        )

    return "caregiver", caregiver


def get_accessible_patient(
    patient_id: int,
    actor_type: str,
    actor,
    db: Session,
) -> Patient:
    """A patient can access only their own records."""
    query = db.query(Patient).filter(Patient.id == patient_id)

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(
            Patient.caregiver_id == actor.id
        )

    patient = query.first()

    if patient is None:
        # Do not reveal whether another user's patient exists.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )

    return patient


def get_accessible_schedule(
    schedule_id: int,
    actor_type: str,
    actor,
    db: Session,
) -> Schedule:
    """Return a schedule only to its patient or their caregiver."""
    query = (
        db.query(Schedule)
        .join(Patient, Schedule.patient_id == Patient.id)
        .filter(Schedule.id == schedule_id)
    )

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(
            Patient.caregiver_id == actor.id
        )

    schedule = query.first()

    if schedule is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Schedule activity not found",
        )

    return schedule


@router.post(
    "/patients/{patient_id}/schedule",
    response_model=ScheduleResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_schedule(
    patient_id: int,
    schedule_data: ScheduleCreate,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    get_accessible_patient(
        patient_id, actor_type, actor, db
    )

    schedule = Schedule(
        patient_id=patient_id,
        title=schedule_data.title,
        description=schedule_data.description,
        activity_date=schedule_data.activity_date,
        activity_time=schedule_data.activity_time,
        activity_type=schedule_data.activity_type,
        completed=schedule_data.completed,
    )

    try:
        db.add(schedule)
        db.commit()
        db.refresh(schedule)
        return schedule
    except Exception:
        db.rollback()
        raise


@router.get(
    "/patients/{patient_id}/schedule",
    response_model=list[ScheduleResponse],
)
def list_schedule(
    patient_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    get_accessible_patient(
        patient_id, actor_type, actor, db
    )

    return (
        db.query(Schedule)
        .filter(Schedule.patient_id == patient_id)
        .order_by(
            Schedule.activity_date,
            Schedule.activity_time,
            Schedule.id,
        )
        .all()
    )


@router.put(
    "/schedule/{schedule_id}",
    response_model=ScheduleResponse,
)
def update_schedule(
    schedule_id: int,
    schedule_data: ScheduleUpdate,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    schedule = get_accessible_schedule(
        schedule_id, actor_type, actor, db
    )

    updates = schedule_data.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one field to update",
        )

    for field, value in updates.items():
        setattr(schedule, field, value)

    try:
        db.commit()
        db.refresh(schedule)
        return schedule
    except Exception:
        db.rollback()
        raise


@router.delete(
    "/schedule/{schedule_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_schedule(
    schedule_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    schedule = get_accessible_schedule(
        schedule_id, actor_type, actor, db
    )

    try:
        db.delete(schedule)
        db.commit()
    except Exception:
        db.rollback()
        raise

    return None
