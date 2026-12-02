
import re
from collections import Counter


# These are text signals, not medical diagnoses.
EMOTION_PATTERNS = {
    "distress": [
        r"\b(i am scared|i'm scared|i feel afraid|i am frightened)\b",
        r"\b(i am worried|i'm worried|i feel unsafe|help me please)\b",
        r"\b(i feel overwhelmed|i cannot cope|i can't cope)\b",
    ],
    "confusion": [
        r"\b(i am confused|i'm confused|i don't understand)\b",
        r"\b(where am i|what is happening|what's happening)\b",
        r"\b(i don't remember|i cannot remember|i can't remember)\b",
    ],
    "sadness": [
        r"\b(i feel sad|i am sad|i'm sad|i feel lonely)\b",
        r"\b(i feel alone|i miss my family|i feel hopeless)\b",
    ],
    "urgent_concern": [
        r"\b(i want to hurt myself|i might hurt myself)\b",
        r"\b(i want to die|i am going to kill myself)\b",
        r"\b(someone is hurting me|i am in immediate danger)\b",
    ],
}

REPEATED_CONCERN_PATTERNS = [
    r"\b(where is my (wife|husband|mother|father|son|daughter))\b",
    r"\b(when am i going home|when can i go home)\b",
    r"\b(what time is it|what day is it)\b",
]


def detect_emotion(message: str) -> dict:
    """Identify possible emotional signals in a text message."""

    if not isinstance(message, str) or not message.strip():
        return {
            "emotion": "neutral",
            "signals": [],
            "alert_recommended": False,
            "confidence": "low",
        }

    text = re.sub(r"\s+", " ", message.lower()).strip()
    signals = []

    for emotion, patterns in EMOTION_PATTERNS.items():
        if any(re.search(pattern, text) for pattern in patterns):
            signals.append(emotion)

    if "urgent_concern" in signals:
        emotion = "urgent_concern"
        alert_recommended = True
        confidence = "keyword_match"
    elif "distress" in signals:
        emotion = "distress"
        alert_recommended = True
        confidence = "keyword_match"
    elif "confusion" in signals:
        emotion = "confusion"
        alert_recommended = True
        confidence = "keyword_match"
    elif "sadness" in signals:
        emotion = "sadness"
        alert_recommended = False
        confidence = "keyword_match"
    else:
        emotion = "neutral"
        alert_recommended = False
        confidence = "low"

    return {
        "emotion": emotion,
        "signals": signals,
        "alert_recommended": alert_recommended,
        "confidence": confidence,
    }


def has_repeated_concern(
    message: str,
    recent_user_messages: list[str],
    threshold: int = 3,
) -> bool:
    """Check whether a matching concern appears repeatedly."""

    if not isinstance(message, str) or not message.strip():
        return False

    if threshold < 2:
        threshold = 2

    messages = [
        item.lower()
        for item in (recent_user_messages + [message])
        if isinstance(item, str)
    ]

    for pattern in REPEATED_CONCERN_PATTERNS:
        count = sum(
            1
            for item in messages
            if re.search(pattern, item)
        )

        if count >= threshold:
            return True

    return False
