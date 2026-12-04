
from transformers import pipeline
import torch

MODEL_NAME = "Horizon-Labs/multilingual-emotions-small"

_classifier = None

EMOTION_MAPPING = {
    "anger": "anger",
    "annoyance": "anger",

    "fear": "fear",
    "nervousness": "fear",

    "joy": "joy",
    "excitement": "joy",
    "amusement": "joy",
    "optimism": "joy",
    "pride": "joy",
    "gratitude": "joy",

    "sadness": "sadness",
    "grief": "sadness",
    "disappointment": "sadness",

    "confusion": "confusion",
    "curiosity": "confusion",

    "neutral": "neutral"
}


def load_model():
    global _classifier

    if _classifier is None:
        device = 0 if torch.cuda.is_available() else -1

        print("Loading Text Emotion Recognition model...")

        _classifier = pipeline(
            "text-classification",
            model=MODEL_NAME,
            tokenizer=MODEL_NAME,
            device=device,
            top_k=None
        )

        print("Text Emotion model loaded successfully!")

    return _classifier


def predict_emotion(text: str):

    if not text or not text.strip():
        raise ValueError("Input text cannot be empty.")

    classifier = load_model()

    predictions = classifier(text.strip())[0]

    # Combine scores of related emotions
    grouped_scores = {}

    for item in predictions:
        original = item["label"].lower()
        score = item["score"]

        category = EMOTION_MAPPING.get(
            original, original
        )

        grouped_scores[category] = (
            grouped_scores.get(category, 0) + score
        )

    best_emotion = max(
        grouped_scores,
        key=grouped_scores.get
    )

    return {
        "input_text": text,
        "predicted_emotion": best_emotion,
        "confidence": round(grouped_scores[best_emotion], 4),
        "original_emotions": predictions,
        "grouped_emotions": grouped_scores,
        "model": MODEL_NAME
    }
