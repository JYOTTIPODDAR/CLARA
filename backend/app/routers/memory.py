
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.memory import Memory
from app.schemas.memory import (
    MemoryCreate,
    MemoryUpdate,
    MemoryResponse,
)

router = APIRouter(tags=["Patient Memories"])


def get_current_actor(payload: dict, db: Session):
    """Resolve the current caregiver or patient from the JWT."""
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
    query = db.query(Patient).filter(Patient.id == patient_id)

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(Patient.caregiver_id == actor.id)

    patient = query.first()

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )

    return patient


def get_accessible_memory(
    memory_id: int,
    actor_type: str,
    actor,
    db: Session,
) -> Memory:
    query = (
        db.query(Memory)
        .join(Patient, Memory.patient_id == Patient.id)
        .filter(Memory.id == memory_id)
    )

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(Patient.caregiver_id == actor.id)

    memory = query.first()

    if memory is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Memory not found",
        )

    return memory


@router.post(
    "/patients/{patient_id}/memories",
    response_model=MemoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_memory(
    patient_id: int,
    memory_data: MemoryCreate,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    get_accessible_patient(patient_id, actor_type, actor, db)

    memory = Memory(
        patient_id=patient_id,
        category=memory_data.category,
        content=memory_data.content,
        source=memory_data.source,
        importance=memory_data.importance,
    )

    try:
        db.add(memory)
        db.commit()
        db.refresh(memory)
        return memory
    except Exception:
        db.rollback()
        raise


@router.get(
    "/patients/{patient_id}/memories",
    response_model=list[MemoryResponse],
)
def list_memories(
    patient_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    get_accessible_patient(patient_id, actor_type, actor, db)

    return (
        db.query(Memory)
        .filter(Memory.patient_id == patient_id)
        .order_by(
            Memory.importance.desc(),
            Memory.created_at.desc(),
            Memory.id.desc(),
        )
        .all()
    )


@router.put(
    "/memories/{memory_id}",
    response_model=MemoryResponse,
)
def update_memory(
    memory_id: int,
    memory_data: MemoryUpdate,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    memory = get_accessible_memory(
        memory_id, actor_type, actor, db
    )

    updates = memory_data.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one field to update",
        )

    if any(value is None for value in updates.values()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Updated fields cannot be null",
        )

    for field, value in updates.items():
        setattr(memory, field, value)

    try:
        db.commit()
        db.refresh(memory)
        return memory
    except Exception:
        db.rollback()
        raise


@router.delete(
    "/memories/{memory_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_memory(
    memory_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)

    memory = get_accessible_memory(
        memory_id, actor_type, actor, db
    )

    try:
        db.delete(memory)
        db.commit()
    except Exception:
        db.rollback()
        raise

    return None
