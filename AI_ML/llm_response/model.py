
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

from .prompt import SYSTEM_PROMPT


# Load .env from CLARA project root
PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env", override=True)

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

_client = None


def load_model():
    """Initialize Gemini client."""
    global _client

    if not API_KEY:
        raise ValueError("GEMINI_API_KEY not found in .env file")

    if _client is None:
        _client = genai.Client(api_key=API_KEY)

    return _client


def generate_response(
    user_message: str,
    emotion: str = "neutral",
    language: str = "auto",
    conversation_history: list = None
):
    """
    Generate an empathetic CLARA response using Gemini.
    """

    if not user_message or not user_message.strip():
        raise ValueError("User message cannot be empty")

    client = load_model()

    history_text = ""

    if conversation_history:
        for item in conversation_history[-10:]:
            role = item.get("role", "user")
            message = item.get("message", "")

            if message:
                history_text += f"{role}: {message}\n"

    user_prompt = f"""
Patient's message: {user_message}

Detected emotion: {emotion}
Preferred language: {language}

Previous conversation:
{history_text if history_text else "No previous conversation."}

Generate a short, empathetic response as CLARA.
Respond in the patient's preferred language.
If language is auto, follow the language of the patient's message.
"""

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            temperature=0.6,
            max_output_tokens=200
        )
    )

    answer = response.text

    if not answer:
        raise RuntimeError("Gemini returned an empty response")

    return {
        "response": answer.strip(),
        "emotion": emotion,
        "language": language,
        "model": MODEL_NAME
    }
