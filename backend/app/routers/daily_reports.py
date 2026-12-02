from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo
from collections import Counter

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.conversation import Conversation
from app.models.schedule import Schedule
from app.models.memory import Memory
from app.models.alert import Alert
from app.models.emotion_record import EmotionRecord
from app.routers.emotion_analytics import get_accessible_patient


router = APIRouter(tags=["Daily Reports"])

APP_TIMEZONE = ZoneInfo("Asia/Kolkata")


@router.get("/patients/{patient_id}/daily-report")
def get_daily_report(
    patient_id: int,
    report_date: date = Query(default=None),
    db: Session = Depends(get_db),
    payload: dict = Depends(get_token_payload),
):
    patient = get_accessible_patient(
        patient_id=patient_id,
        payload=payload,
        db=db
    )

    selected_date = report_date or datetime.now(APP_TIMEZONE).date()

    local_start = datetime.combine(
        selected_date,
        time.min,
        tzinfo=APP_TIMEZONE
    )
    local_end = local_start + timedelta(days=1)

    start_utc = local_start.astimezone(timezone.utc)
    end_utc = local_end.astimezone(timezone.utc)

    # Conversation activity
    conversations = db.query(Conversation).filter(
        Conversation.patient_id == patient.id,
        Conversation.created_at >= start_utc,
        Conversation.created_at < end_utc
    ).all()

    total_messages = len(conversations)

    patient_messages = sum(
        1 for item in conversations
        if (item.role or "").lower() in ("patient", "user")
    )

    clara_responses = sum(
        1 for item in conversations
        if (item.role or "").lower() in ("assistant", "clara")
    )

    unique_sessions = len({
        item.session_id
        for item in conversations
        if item.session_id
    })

    # Schedule activity
    schedules = db.query(Schedule).filter(
        Schedule.patient_id == patient.id,
        Schedule.activity_date == selected_date
    ).all()

    total_schedules = len(schedules)
    completed_schedules = sum(1 for item in schedules if item.completed)
    pending_schedules = total_schedules - completed_schedules

    # Memories added
    memories = db.query(Memory).filter(
        Memory.patient_id == patient.id,
        Memory.created_at >= start_utc,
        Memory.created_at < end_utc
    ).all()

    memory_categories = Counter(
        item.category or "general"
        for item in memories
    )

    # Alerts
    alerts = db.query(Alert).filter(
        Alert.patient_id == patient.id,
        Alert.created_at >= start_utc,
        Alert.created_at < end_utc
    ).all()

    total_alerts = len(alerts)
    read_alerts = sum(1 for item in alerts if item.is_read)
    unread_alerts = total_alerts - read_alerts

    alert_types = Counter(
        item.alert_type or "general"
        for item in alerts
    )

    # Emotion records
    emotion_records = db.query(EmotionRecord).filter(
        EmotionRecord.patient_id == patient.id,
        EmotionRecord.created_at >= start_utc,
        EmotionRecord.created_at < end_utc
    ).all()

    emotion_counts = Counter(
        (item.emotion or "neutral").lower()
        for item in emotion_records
    )

    total_emotions = len(emotion_records)

    emotion_distribution = [
        {
            "emotion": emotion,
            "count": count,
            "percentage": round((count / total_emotions) * 100, 2)
            if total_emotions else 0
        }
        for emotion, count in emotion_counts.most_common()
    ]

    return {
        "patient": {
            "id": patient.id,
            "name": patient.name
        },
        "report_date": selected_date.isoformat(),
        "activity": {
            "total_messages": total_messages,
            "patient_messages": patient_messages,
            "clara_responses": clara_responses,
            "unique_sessions": unique_sessions
        },
        "schedules": {
            "total": total_schedules,
            "completed": completed_schedules,
            "pending": pending_schedules
        },
        "memories": {
            "total_added": len(memories),
            "categories": dict(memory_categories)
        },
        "alerts": {
            "total": total_alerts,
            "read": read_alerts,
            "unread": unread_alerts,
            "types": dict(alert_types)
        },
        "emotions": {
            "total_records": total_emotions,
            "distribution": emotion_distribution
        }
    }