from datetime import datetime, timedelta, timezone
from collections import Counter, defaultdict

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.patient import Patient
from app.models.caregiver import Caregiver
from app.models.emotion_record import EmotionRecord


router = APIRouter(tags=["Emotion Analytics"])


def get_accessible_patient(
    patient_id: int,
    payload: dict,
    db: Session,
):
    subject = payload.get("sub")

    if not isinstance(subject, str) or not subject:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )

    # Patient authentication
    if subject.startswith("patient:"):
        try:
            token_patient_id = int(subject.split(":", 1)[1])
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid patient token.",
            )

        if token_patient_id != patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access your own emotion analytics.",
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
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient not found or inactive.",
            )

        return patient

    # Caregiver authentication
    try:
        caregiver_id = int(subject)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid caregiver token.",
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
            detail="Caregiver account not found or inactive.",
        )

    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.caregiver_id == caregiver.id,
            Patient.is_active == 1,
        )
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found.",
        )

    return patient


def normalize_datetime(value):
    if value is None:
        return None

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


@router.get("/patients/{patient_id}/emotion-analytics")
def get_patient_emotion_analytics(
    patient_id: int,
    days: int = Query(default=30, ge=1, le=365),
    period: str = Query(default="daily", pattern="^(daily|weekly)$"),
    db: Session = Depends(get_db),
    payload: dict = Depends(get_token_payload),
):
    patient = get_accessible_patient(
        patient_id=patient_id,
        payload=payload,
        db=db,
    )

    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=days)

    records = (
        db.query(EmotionRecord)
        .filter(
            EmotionRecord.patient_id == patient.id,
            EmotionRecord.created_at >= start_date,
            EmotionRecord.created_at <= now,
        )
        .order_by(
            EmotionRecord.created_at.desc(),
            EmotionRecord.id.desc(),
        )
        .all()
    )

    total_records = len(records)

    # Emotion-wise distribution
    emotion_counter = Counter(
        (record.emotion or "neutral").lower()
        for record in records
    )

    distribution = []

    for emotion, count in emotion_counter.most_common():
        percentage = (
            round((count / total_records) * 100, 2)
            if total_records
            else 0
        )

        distribution.append({
            "emotion": emotion,
            "count": count,
            "percentage": percentage,
        })

    # Daily / weekly trend aggregation
    trend_data = defaultdict(Counter)

    for record in records:
        created_at = normalize_datetime(record.created_at)

        if created_at is None:
            continue

        if period == "weekly":
            week_start = (
                created_at.date()
                - timedelta(days=created_at.weekday())
            )
            bucket = week_start.isoformat()
        else:
            bucket = created_at.date().isoformat()

        emotion = (record.emotion or "neutral").lower()

        trend_data[bucket][emotion] += 1

    trends = []

    for bucket in sorted(trend_data.keys()):
        counts = dict(trend_data[bucket])

        trends.append({
            "date": bucket,
            "total": sum(counts.values()),
            "emotions": counts,
        })

    # Track important emotional signals
    distress_count = emotion_counter.get("distress", 0)
    confusion_count = emotion_counter.get("confusion", 0)
    sadness_count = emotion_counter.get("sadness", 0)
    urgent_concern_count = emotion_counter.get("urgent_concern", 0)

    # Latest recorded emotion
    latest = records[0] if records else None

    latest_emotion = None

    if latest:
        latest_emotion = {
            "id": latest.id,
            "emotion": latest.emotion,
            "signals": latest.signals or [],
            "confidence": latest.confidence,
            "source": latest.source,
            "created_at": latest.created_at,
        }

    # Complete history
    history = [
        {
            "id": record.id,
            "emotion": record.emotion,
            "signals": record.signals or [],
            "confidence": record.confidence,
            "source": record.source,
            "created_at": record.created_at,
        }
        for record in records
    ]

    return {
        "patient_id": patient.id,
        "patient_name": patient.name,
        "period": period,
        "days": days,
        "total_records": total_records,
        "latest_emotion": latest_emotion,
        "emotion_distribution": distribution,
        "emotion_tracking": {
            "distress": distress_count,
            "confusion": confusion_count,
            "sadness": sadness_count,
            "urgent_concern": urgent_concern_count,
        },
        "mood_trends": trends,
        "history": history,
        "disclaimer": (
            "These are text-based detected emotional signals, "
            "not clinical mood assessments or medical diagnoses."
        ),
    }