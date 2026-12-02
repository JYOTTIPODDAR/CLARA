from datetime import datetime, timedelta, timezone
import logging

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.conversation import Conversation
from app.models.alert import Alert
from app.models.emotion_record import EmotionRecord

from app.schemas.conversation import (
    ConversationCreate,
    ConversationResponse,
)

from app.services.emotion_detection import (
    detect_emotion,
    has_repeated_concern,
)
from app.services.memory_service import (
    get_patient_memories,
    build_memory_context,
)
from app.services.response_generator import generate_clara_response


logger = logging.getLogger(__name__)

router = APIRouter(tags=["Conversations"])


class PatientChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    session_id: str | None = Field(default=None, max_length=100)


class PatientChatResponse(BaseModel):
    patient_message: ConversationResponse
    assistant_message: ConversationResponse
    emotion: str
    alert_created: bool


def get_authenticated_chat_context(
    payload: dict,
    patient_id: int,
    db: Session,
):
    """
    Authenticate the patient or their owning caregiver.
    Patient.is_active is compared with 1 because the current
    database column uses an integer type.
    """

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
                detail="You can only access your own chat.",
            )

        patient = (
            db.query(Patient)
            .filter(
                Patient.id == token_patient_id,
                Patient.is_active == 1,
            )
            .first()
        )

        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Patient account not found or inactive.",
            )

        caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.id == patient.caregiver_id,
                Caregiver.is_active.is_(True),
            )
            .first()
        )

        if caregiver is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patient caregiver account is unavailable.",
            )

        return patient, caregiver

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

    return patient, caregiver


def build_alert_details(
    emotion_result: dict,
    repeated_concern: bool,
):
    emotion = emotion_result.get("emotion", "neutral")

    if emotion == "urgent_concern":
        return (
            "Possible urgent safety concern",
            "A patient message may indicate an immediate safety concern. Please check on the patient promptly.",
            "urgent",
        )

    if emotion == "distress":
        return (
            "Possible patient distress",
            "A patient message contains language associated with possible distress. Please check in with the patient.",
            "distress",
        )

    if emotion == "confusion":
        return (
            "Possible patient confusion",
            "A patient message may indicate confusion or memory difficulty. Please check in with the patient.",
            "confusion",
        )

    if repeated_concern:
        return (
            "Repeated patient concern",
            "Recent messages suggest the patient may be repeating a concern. Consider offering reassurance.",
            "repeated_concern",
        )

    return None


def has_recent_unread_alert(
    db: Session,
    patient_id: int,
    alert_type: str,
    minutes: int = 30,
) -> bool:
    alert = (
        db.query(Alert)
        .filter(
            Alert.patient_id == patient_id,
            Alert.alert_type == alert_type,
            Alert.is_read.is_(False),
        )
        .order_by(
            Alert.created_at.desc(),
            Alert.id.desc(),
        )
        .first()
    )

    if alert is None or alert.created_at is None:
        return False

    created_at = alert.created_at

    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)

    age = datetime.now(timezone.utc) - created_at

    return timedelta(0) <= age <= timedelta(minutes=minutes)


# --------------------------------------------------
# CREATE A CONVERSATION MESSAGE
# --------------------------------------------------

@router.post(
    "/patients/{patient_id}/conversations",
    response_model=ConversationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_conversation(
    patient_id: int,
    conversation_data: ConversationCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_token_payload),
):
    patient, _caregiver = get_authenticated_chat_context(
        payload=payload,
        patient_id=patient_id,
        db=db,
    )

    role = conversation_data.role.strip()
    content = conversation_data.content.strip()

    if role not in {"user", "assistant", "caregiver"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Role must be user, assistant, or caregiver.",
        )

    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Conversation content cannot be empty.",
        )

    conversation = Conversation(
        patient_id=patient.id,
        role=role,
        content=content,
        session_id=conversation_data.session_id,
    )

    try:
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation

    except Exception as exc:
        db.rollback()
        logger.exception("Failed to create conversation.")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save conversation.",
        ) from exc


# --------------------------------------------------
# CHAT WITH CLARA
# --------------------------------------------------

@router.post(
    "/patients/{patient_id}/chat",
    response_model=PatientChatResponse,
    status_code=status.HTTP_201_CREATED,
)
def chat_with_clara(
    patient_id: int,
    data: PatientChatRequest,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_token_payload),
):
    patient, caregiver = get_authenticated_chat_context(
        payload=payload,
        patient_id=patient_id,
        db=db,
    )

    message = data.message.strip()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Message cannot be empty.",
        )

    # Load saved patient memories.
    try:
        memories = get_patient_memories(
            db=db,
            patient_id=patient.id,
            caregiver_id=caregiver.id,
            limit=20,
        )

        memory_context = build_memory_context(memories)

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found or access denied.",
        ) from exc

    except Exception as exc:
        db.rollback()
        logger.exception("Failed to retrieve patient memories.")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to retrieve patient memories.",
        ) from exc

    # Load recent conversation history.
    history_query = db.query(Conversation).filter(
        Conversation.patient_id == patient.id,
    )

    if data.session_id is not None:
        history_query = history_query.filter(
            Conversation.session_id == data.session_id,
        )

    recent_messages = (
        history_query
        .order_by(
            Conversation.created_at.desc(),
            Conversation.id.desc(),
        )
        .limit(12)
        .all()
    )

    recent_messages.reverse()

    history = [
        {
            "role": item.role,
            "content": item.content,
        }
        for item in recent_messages
        if item.role in {"user", "assistant"}
    ]

    recent_user_messages = [
        item.content
        for item in recent_messages
        if item.role == "user"
    ]

    # Detect possible emotional signals.
    emotion_result = detect_emotion(message)

    repeated_concern = has_repeated_concern(
        message,
        recent_user_messages,
        threshold=3,
    )

    # Generate the response using the existing Gemini service.
    try:
        assistant_text = generate_clara_response(
            message=message,
            context=memory_context,
            history=history,
        )

        if (
            not isinstance(assistant_text, str)
            or not assistant_text.strip()
        ):
            raise ValueError(
                "The response generator returned an empty response."
            )

        assistant_text = assistant_text.strip()

    except Exception as exc:
        logger.exception("CLARA response generation failed.")

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="CLARA could not generate a response. Please try again.",
        ) from exc

    # Prepare both conversation records.
    patient_message = Conversation(
        patient_id=patient.id,
        role="user",
        content=message,
        session_id=data.session_id,
    )

    assistant_message = Conversation(
        patient_id=patient.id,
        role="assistant",
        content=assistant_text,
        session_id=data.session_id,
    )

    # Prepare the detected emotion record.
    emotion_record = EmotionRecord(
        patient_id=patient.id,
        emotion=emotion_result.get("emotion", "neutral"),
        signals=emotion_result.get("signals", []),
        confidence=None,
        source="chat",
    )

    alert_details = build_alert_details(
        emotion_result=emotion_result,
        repeated_concern=repeated_concern,
    )

    alert_created = False

    try:
        # Save conversations and emotion in one transaction.
        db.add(patient_message)
        db.add(assistant_message)
        db.add(emotion_record)

        db.flush()

        # Avoid creating duplicate unread alerts repeatedly.
        if alert_details is not None:
            title, alert_message, alert_type = alert_details

            if not has_recent_unread_alert(
                db=db,
                patient_id=patient.id,
                alert_type=alert_type,
            ):
                db.add(
                    Alert(
                        patient_id=patient.id,
                        title=title,
                        message=alert_message,
                        alert_type=alert_type,
                        is_read=False,
                    )
                )

                alert_created = True

        db.commit()

        db.refresh(patient_message)
        db.refresh(assistant_message)
        db.refresh(emotion_record)

    except Exception as exc:
        db.rollback()
        logger.exception("Failed to save CLARA conversation and emotion.")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save the conversation.",
        ) from exc

    return PatientChatResponse(
        patient_message=patient_message,
        assistant_message=assistant_message,
        emotion=emotion_result.get("emotion", "neutral"),
        alert_created=alert_created,
    )


# --------------------------------------------------
# GET LATEST CONVERSATION MESSAGES
# --------------------------------------------------

@router.get(
    "/patients/{patient_id}/conversations",
    response_model=list[ConversationResponse],
)
def list_conversations(
    patient_id: int,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session_id: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
    payload: dict = Depends(get_token_payload),
):
    patient, _caregiver = get_authenticated_chat_context(
        payload=payload,
        patient_id=patient_id,
        db=db,
    )

    query = db.query(Conversation).filter(
        Conversation.patient_id == patient.id,
    )

    if session_id is not None:
        query = query.filter(
            Conversation.session_id == session_id,
        )

    # Fetch latest messages first.
    recent_messages = (
        query
        .order_by(
            Conversation.created_at.desc(),
            Conversation.id.desc(),
        )
        .offset(offset)
        .limit(limit)
        .all()
    )

    # Display selected messages in chronological order.
    recent_messages.reverse()

    return recent_messages


# --------------------------------------------------
# DELETE A CONVERSATION MESSAGE
# --------------------------------------------------

@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_token_payload),
):
    subject = payload.get("sub", "")

    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )

    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    patient = (
        db.query(Patient)
        .filter(Patient.id == conversation.patient_id)
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    # Patient may delete only their own conversation.
    if subject.startswith("patient:"):
        try:
            own_patient_id = int(subject.split(":", 1)[1])
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid patient token.",
            )

        if own_patient_id != patient.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only delete your own conversation.",
            )

        if patient.is_active != 1:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patient account is inactive.",
            )

    # Caregiver may delete only conversations belonging to their patients.
    else:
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

        if patient.caregiver_id != caregiver.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only delete conversations for your patients.",
            )

    try:
        db.delete(conversation)
        db.commit()

    except Exception as exc:
        db.rollback()
        logger.exception("Failed to delete conversation.")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete conversation.",
        ) from exc

    return None