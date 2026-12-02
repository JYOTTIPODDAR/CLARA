
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.alert import Alert
from app.models.caregiver import Caregiver
from app.models.patient import Patient


router = APIRouter(prefix="/alerts", tags=["Alerts"])


def get_actor(payload: dict, db: Session):
    """Identify the authenticated caregiver or patient."""
    subject = payload.get("sub")

    if not isinstance(subject, str) or not subject:
        raise HTTPException(status_code=401, detail="Invalid token")

    if subject.startswith("patient:"):
        try:
            patient_id = int(subject.split(":", 1)[1])
        except ValueError:
            raise HTTPException(status_code=401, detail="Invalid patient token")

        patient = db.query(Patient).filter(
            Patient.id == patient_id,
            Patient.is_active == 1,
        ).first()

        if not patient:
            raise HTTPException(status_code=401, detail="Patient not found")

        return "patient", patient

    try:
        caregiver_id = int(subject)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid caregiver token")

    caregiver = db.query(Caregiver).filter(
        Caregiver.id == caregiver_id,
        Caregiver.is_active.is_(True),
    ).first()

    if not caregiver:
        raise HTTPException(status_code=401, detail="Caregiver not found")

    return "caregiver", caregiver


def accessible_patient(patient_id: int, actor_type: str, actor, db: Session):
    query = db.query(Patient).filter(Patient.id == patient_id)

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(Patient.caregiver_id == actor.id)

    patient = query.first()

    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    return patient


class AlertCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    message: str = Field(min_length=1)
    alert_type: str = Field(default="general", max_length=50)


@router.get("/patient/{patient_id}")
def list_patient_alerts(
    patient_id: int,
    unread_only: bool = False,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_actor(payload, db)
    accessible_patient(patient_id, actor_type, actor, db)

    query = db.query(Alert).filter(Alert.patient_id == patient_id)

    if unread_only:
        query = query.filter(Alert.is_read.is_(False))

    alerts = query.order_by(Alert.created_at.desc(), Alert.id.desc()).all()

    return [
        {
            "id": alert.id,
            "patient_id": alert.patient_id,
            "title": alert.title,
            "message": alert.message,
            "alert_type": alert.alert_type,
            "is_read": alert.is_read,
            "created_at": alert.created_at,
        }
        for alert in alerts
    ]


@router.get("/summary")
def alert_summary(
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_actor(payload, db)

    if actor_type == "patient":
        patient_ids = [actor.id]
    else:
        patient_ids = [
            patient.id
            for patient in db.query(Patient.id).filter(
                Patient.caregiver_id == actor.id
            ).all()
        ]

    if not patient_ids:
        return {"total": 0, "unread": 0, "recent": []}

    query = db.query(Alert).filter(Alert.patient_id.in_(patient_ids))

    total = query.count()
    unread = query.filter(Alert.is_read.is_(False)).count()

    recent = query.order_by(
        Alert.created_at.desc(), Alert.id.desc()
    ).limit(5).all()

    return {
        "total": total,
        "unread": unread,
        "recent": [
            {
                "id": alert.id,
                "patient_id": alert.patient_id,
                "title": alert.title,
                "message": alert.message,
                "alert_type": alert.alert_type,
                "is_read": alert.is_read,
                "created_at": alert.created_at,
            }
            for alert in recent
        ],
    }


@router.post("/patient/{patient_id}", status_code=status.HTTP_201_CREATED)
def create_patient_alert(
    patient_id: int,
    data: AlertCreate,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_actor(payload, db)

    # Patients cannot create alerts on behalf of other patients.
    accessible_patient(patient_id, actor_type, actor, db)

    alert = Alert(
        patient_id=patient_id,
        title=data.title.strip(),
        message=data.message.strip(),
        alert_type=data.alert_type.strip() or "general",
        is_read=False,
    )

    if not alert.title or not alert.message:
        raise HTTPException(status_code=422, detail="Title and message are required")

    db.add(alert)
    db.commit()
    db.refresh(alert)

    return {
        "id": alert.id,
        "patient_id": alert.patient_id,
        "title": alert.title,
        "message": alert.message,
        "alert_type": alert.alert_type,
        "is_read": alert.is_read,
        "created_at": alert.created_at,
    }


@router.patch("/{alert_id}/read")
def mark_alert_read(
    alert_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_actor(payload, db)

    query = (
        db.query(Alert)
        .join(Patient, Alert.patient_id == Patient.id)
        .filter(Alert.id == alert_id)
    )

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(Patient.caregiver_id == actor.id)

    alert = query.first()

    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    alert.is_read = True
    db.commit()
    db.refresh(alert)

    return {"message": "Alert marked as read", "id": alert.id, "is_read": True}
