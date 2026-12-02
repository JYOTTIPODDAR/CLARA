
from sqlalchemy.orm import Session

from app.models.memory import Memory
from app.models.patient import Patient


def get_patient_memories(
    db: Session,
    patient_id: int,
    caregiver_id: int,
    limit: int = 20,
) -> list[Memory]:
    """
    Retrieve recent memories only if the patient belongs
    to the authenticated caregiver.
    """

    if limit < 1 or limit > 100:
        raise ValueError("Limit must be between 1 and 100.")

    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.caregiver_id == caregiver_id,
        )
        .first()
    )

    if patient is None:
        raise ValueError("Patient not found or access denied.")

    return (
        db.query(Memory)
        .filter(Memory.patient_id == patient_id)
        .order_by(
            Memory.importance.desc(),
            Memory.updated_at.desc(),
            Memory.id.desc(),
        )
        .limit(limit)
        .all()
    )


def build_memory_context(memories: list[Memory]) -> str:
    """
    Format saved memories as concise context for Gemini.
    """

    context_items = []

    for memory in memories:
        content = (memory.content or "").strip()

        if not content:
            continue

        # Do not pass Base64 image data to the language model.
        if content.startswith("data:image/"):
            continue

        category = (memory.category or "general").strip()
        source = (memory.source or "unknown").strip()

        # Bound the amount of memory text sent to the model.
        content = content[:800]

        context_items.append(
            f"- Category: {category}; "
            f"Importance: {memory.importance}; "
            f"Source: {source}; "
            f"Memory: {content}"
        )

    if not context_items:
        return ""

    return (
        "Saved patient memories for conversational context:\n"
        + "\n".join(context_items)
        + "\nUse these details only when relevant. "
          "Do not invent personal facts or claim a memory is certain "
          "if the saved information is unclear."
    )
