import os
import re
import time
import random

from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai import errors
from pathlib import Path


from app.services.emotion_detection import detect_emotion


ROOT_DIR = Path(__file__).resolve().parents[3]
load_dotenv(ROOT_DIR / ".env", override=True)

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

client = genai.Client(api_key=API_KEY) if API_KEY else None

MAX_ATTEMPTS = 2
INITIAL_RETRY_DELAY = 0.5
MAX_RETRY_DELAY = 2.0


SYSTEM_PROMPT = """
You are CLARA, a warm, patient and emotionally aware AI companion
for people with memory difficulties.

PERSONALITY:
- Speak naturally, warmly, patiently and empathetically.
- Acknowledge feelings before offering advice.
- Never shame someone for repeating a question.
- Never invent patient memories or personal details.
- Use only the context supplied by the application.
- Never diagnose a medical condition.
- Never claim an alert was sent unless confirmed.
- Never pretend to be a real human.
- Be honest when information is unknown.

LANGUAGE PREFERENCE RULES:

1. An explicit language preference stated by the patient
   must be followed throughout the conversation.

2. The latest explicit language preference from the patient
   overrides any earlier preference.

3. If the patient has requested English, ALWAYS reply
   entirely in English, even if their latest message is Hindi.

4. If the patient has requested Hindi, ALWAYS reply
   entirely in Hindi, even if their latest message is English.

5. If the patient has requested Hinglish, reply naturally
   in Hinglish using Roman script.

6. Do not change an explicit language preference merely
   because the patient sends a message in another language.

7. If no explicit preference exists, match the language
   and writing style of the latest patient message.

8. Never let previous assistant responses determine
   the patient's language preference.

9. Keep the complete response in the selected language.
   Do not unnecessarily mix languages.

ANSWER COMPLETENESS:
- Answer the user's complete request, not just its first part.
- Do not stop after an introduction or opening sentence.
- Follow the requested length and level of detail.
- For explanations, provide clear details and examples.
- For long questions, address all important parts.
- For stories, include a beginning, middle and clear ending.
- If asked for approximately 100 words, aim for 90-120 words.
- Do not return a summary when the user asks for a complete story.
- Avoid unnecessary repetition and filler.

EMOTIONAL SUPPORT:
- Respond gently to sadness, loneliness and distress.
- Explain things patiently when the user seems confused.
- Match the user's positive tone when appropriate.
- Emotion detection is an estimate, not a diagnosis.
- Encourage appropriate real-world help if there may be immediate danger.
"""


def detect_explicit_language_preference(
    message: str,
) -> str | None:
    """
    Detect an explicit request to change CLARA's response language.

    Returns:
        "english", "hindi", "hinglish", or None.
    """

    if not message:
        return None

    text = message.strip().lower()

    # English language preference requests.
    english_patterns = [
        r"\b(speak|talk|reply|respond|communicate)\b"
        r".{0,35}\b(only\s+)?english\b",

        r"\b(english)\b.{0,35}"
        r"\b(speak|talk|reply|respond|communicate)\b",

        r"\bfrom now on\b.{0,40}\benglish\b",

        r"\buse english\b",
        r"\benglish please\b",
    ]

    # Hindi language preference requests.
    hindi_patterns = [
        r"\b(speak|talk|reply|respond)\b"
        r".{0,35}\bhindi\b",

        r"\bhindi\b.{0,35}"
        r"\b(speak|talk|reply|respond)\b",

        r"\buse hindi\b",
        r"\bhindi please\b",
    ]

    # Hinglish language preference requests.
    hinglish_patterns = [
        r"\b(speak|talk|reply|respond)\b"
        r".{0,35}\bhinglish\b",

        r"\bhinglish\b.{0,35}"
        r"\b(speak|talk|reply|respond)\b",

        r"\buse hinglish\b",
    ]

    # Romanized Hindi requests.
    romanized_patterns = [
        (
            r"\b(mujhse|mere se|mujhe)\b.{0,40}"
            r"\b(english|angrezi|hindi|hinglish)\b"
            r".{0,35}\b(baat karo|baat karna|bolo|bolna|"
            r"baat kijiye|jawab do|reply karo)\b"
        ),

        (
            r"\b(english|angrezi|hindi|hinglish)\b.{0,35}"
            r"\b(mein|me|mai)\b.{0,35}"
            r"\b(baat karo|baat karna|bolo|bolna|"
            r"baat kijiye|jawab do|reply karo)\b"
        ),
    ]

    # Devanagari Hindi requests.
    devanagari_patterns = [
        (
            r"(मुझसे|मेरे से|मुझे).{0,35}"
            r"(अंग्रेज़ी|अंग्रेजी|इंग्लिश|हिंदी|हिन्दी|हिंग्लिश)"
            r".{0,35}(बात करो|बात करना|बोलो|बोलिए|"
            r"बात कीजिए|जवाब दो|जवाब दीजिए)"
        ),

        (
            r"(अंग्रेज़ी|अंग्रेजी|इंग्लिश|हिंदी|हिन्दी|हिंग्लिश)"
            r".{0,35}(में|मे).{0,35}"
            r"(बात करो|बात करना|बोलो|बोलिए|"
            r"बात कीजिए|जवाब दो|जवाब दीजिए)"
        ),
    ]

    # Check Hinglish first to avoid accidental classification.
    if any(
        re.search(pattern, text)
        for pattern in hinglish_patterns
    ):
        return "hinglish"

    # Check Devanagari requests.
    for pattern in devanagari_patterns:
        if re.search(pattern, text):
            if re.search(r"हिंग्लिश", text):
                return "hinglish"

            if re.search(
                r"(अंग्रेज़ी|अंग्रेजी|इंग्लिश)",
                text
            ):
                return "english"

            return "hindi"

    # Check Romanized Hindi requests.
    for pattern in romanized_patterns:
        if re.search(pattern, text):
            if re.search(r"\bhinglish\b", text):
                return "hinglish"

            if re.search(r"\b(english|angrezi)\b", text):
                return "english"

            if re.search(r"\bhindi\b", text):
                return "hindi"

    # Check English-language requests.
    if any(
        re.search(pattern, text)
        for pattern in english_patterns
    ):
        return "english"

    # Check Hindi-language requests.
    if any(
        re.search(pattern, text)
        for pattern in hindi_patterns
    ):
        return "hindi"

    return None


def get_conversation_language_preference(
    message: str,
    history: list[dict[str, str]] | None = None,
) -> str | None:
    """
    Find the latest explicit language preference from
    patient messages in the current conversation.

    The current message is checked last because it is
    the newest message.
    """

    patient_messages = []

    if history:
        for item in history:
            if (
                item.get("role") == "user"
                and isinstance(item.get("content"), str)
                and item["content"].strip()
            ):
                patient_messages.append(item["content"])

    # Current message has the highest priority.
    patient_messages.append(message)

    # Search newest patient message first.
    for patient_message in reversed(patient_messages):
        preference = detect_explicit_language_preference(
            patient_message
        )

        if preference:
            return preference

    return None


def build_language_instruction(
    language_preference: str | None,
) -> str:
    """Build the language instruction for Gemini."""

    if language_preference == "english":
        return """
ACTIVE LANGUAGE PREFERENCE: ENGLISH

The patient explicitly requested English.
Respond entirely in English, regardless of the language
used in the latest patient message.

Do not reply in Hindi or Hinglish.
This preference remains active until the patient explicitly
requests another response language.
"""

    if language_preference == "hindi":
        return """
ACTIVE LANGUAGE PREFERENCE: HINDI

The patient explicitly requested Hindi.
Respond entirely in Hindi using Devanagari script,
regardless of the language used in the latest message.

Do not reply in English or Hinglish unless the patient
explicitly requests a language change.
"""

    if language_preference == "hinglish":
        return """
ACTIVE LANGUAGE PREFERENCE: HINGLISH

The patient explicitly requested Hinglish.
Respond naturally using Hindi and English in Roman script.

Do not switch to pure Hindi or pure English unless
the patient explicitly requests a language change.
"""

    return """
ACTIVE LANGUAGE PREFERENCE: NOT SET

No explicit response-language preference was found
in the conversation.

Match the language and writing style of the latest
patient message:

- English message: respond in English.
- Hindi in Devanagari: respond in Hindi.
- Romanized Hindi: respond in Hinglish.
- Mixed Hindi-English: respond naturally in the same mixture.

Do not infer a permanent language preference from
a single message.
"""


def _generate(
    prompt: str,
    max_tokens: int = 900,
) -> str:
    """Generate one response from Gemini."""

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            temperature=0.6,
            max_output_tokens=max_tokens,
            thinking_config=types.ThinkingConfig(
                thinking_level="low"
            ),
        ),
    )

    answer = response.text

    candidates = getattr(
        response,
        "candidates",
        None
    ) or []

    if candidates:
        finish_reason = getattr(
            candidates[0],
            "finish_reason",
            None
        )

        print(
            f"[CLARA] Gemini finish reason: {finish_reason}"
        )

    if not answer or not answer.strip():
        raise RuntimeError(
            "Gemini returned an empty response."
        )

    return answer.strip()


def generate_clara_response(
    message: str,
    context: str | None = None,
    history: list[dict[str, str]] | None = None,
) -> str:

    if not message or not message.strip():
        raise ValueError("Message cannot be empty.")

    if client is None:
        raise RuntimeError(
            "GEMINI_API_KEY is missing. Check your backend .env file."
        )

    message = message.strip()

    # Detect emotional signals.
    try:
        emotion_result = detect_emotion(message)

        if not isinstance(emotion_result, dict):
            emotion_result = {}

    except Exception:
        emotion_result = {}

    emotion = str(
        emotion_result.get("emotion", "neutral")
    ).strip().lower()

    # Determine the active response language.
    language_preference = get_conversation_language_preference(
        message=message,
        history=history,
    )

    language_instruction = build_language_instruction(
        language_preference
    )

    print(
        f"[CLARA] Active language preference: "
        f"{language_preference or 'auto-detect'}"
    )

    parts = [
        f"Estimated emotional signal: {emotion}.",
        (
            "Use this signal cautiously and prioritize "
            "the patient's actual words."
        ),
        language_instruction,
    ]

    # Approved patient memory context.
    if context and context.strip():
        parts.append(
            "Approved patient context:\n" + context.strip()
        )

    # Recent conversation history.
    if history:
        for item in history[-6:]:
            role = item.get("role")
            content = item.get("content", "")

            if (
                role in ("user", "assistant")
                and isinstance(content, str)
                and content.strip()
            ):
                parts.append(
                    f"{role}: {content.strip()}"
                )

    # Latest patient message.
    parts.append(
        "Patient's latest message:\n" + message
    )

    prompt = "\n\n".join(parts)

    lower_message = message.lower()

    story_requested = any(
        phrase in lower_message
        for phrase in (
            "story",
            "kahani",
            "bedtime story",
            "short story",
            "complete story",
            "कहानी",
            "किस्सा",
        )
    )

    long_answer_requested = story_requested or any(
        phrase in lower_message
        for phrase in (
            "in detail",
            "explain fully",
            "explain in detail",
            "approximately 100 words",
            "100 words",
            "200 words",
            "step by step",
            "complete explanation",
            "long answer",
            "विस्तार से",
            "समझाओ",
            "पूरी जानकारी",
        )
    )

    start_time = time.perf_counter()

    for attempt in range(MAX_ATTEMPTS):
        try:
            answer = _generate(prompt)

            # Regenerate only when a requested long answer
            # is clearly too short.
            if long_answer_requested:

                word_count = len(answer.split())

                minimum_words = (
                    60 if story_requested else 35
                )

                if word_count < minimum_words:

                    print(
                        f"[CLARA] Incomplete long answer "
                        f"({word_count} words); regenerating."
                    )

                    retry_prompt = (
                        prompt
                        + "\n\nIMPORTANT: Your previous draft was "
                        "incomplete. Produce the FULL requested answer. "
                        "Do not stop after an introduction. "
                        "Follow the ACTIVE LANGUAGE PREFERENCE exactly. "
                        + (
                            "For the story, include a beginning, middle "
                            "and a satisfying ending. Aim for 90-120 words."
                            if story_requested
                            else
                            "Address every part of the user's question "
                            "with sufficient detail and examples."
                        )
                        + "\nReturn only the complete answer."
                    )

                    answer = _generate(retry_prompt)

                    print(
                        f"[CLARA] Regenerated answer: "
                        f"{len(answer.split())} words"
                    )

            elapsed = time.perf_counter() - start_time

            print(
                f"[CLARA] Emotion: {emotion} | "
                f"Language: {language_preference or 'auto-detect'} | "
                f"Total generation time: {elapsed:.2f}s | "
                f"Words: {len(answer.split())}"
            )

            return answer.strip()

        except errors.APIError as exc:

            status_code = getattr(exc, "code", None)

            print("\n========== GEMINI API ERROR ==========")
            print("HTTP Status:", status_code)
            print("Full Error:", str(exc))
            print("Model Name:", MODEL_NAME)
            print("======================================\n")

            raise RuntimeError(
                f"Gemini API Error {status_code}: {str(exc)}"
            ) from exc

            if attempt == MAX_ATTEMPTS - 1:
                raise RuntimeError(
                    "CLARA's AI service is temporarily unavailable. "
                    "Please try again shortly."
                ) from exc

            delay = min(
                INITIAL_RETRY_DELAY * (2 ** attempt),
                MAX_RETRY_DELAY,
            )

            time.sleep(
                delay + random.uniform(0, 0.2)
            )

    raise RuntimeError(
        "CLARA could not generate a response. Please try again."
    )
