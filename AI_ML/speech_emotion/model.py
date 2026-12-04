
import torch
import librosa
import numpy as np

from transformers import (
    AutoFeatureExtractor,
    AutoModelForAudioClassification
)

MODEL_NAME = "superb/wav2vec2-base-superb-er"

DEVICE = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)

_model = None
_processor = None


def load_model():
    """Load the pretrained speech emotion model."""

    global _model, _processor

    if _model is None:
        print(f"Loading Wav2Vec2 on {DEVICE}...")

        _processor = AutoFeatureExtractor.from_pretrained(
            MODEL_NAME
        )

        _model = AutoModelForAudioClassification.from_pretrained(
            MODEL_NAME
        )

        _model.to(DEVICE)
        _model.eval()

        print("Wav2Vec2 loaded successfully!")

    return _model, _processor


def predict_voice_emotion(audio_path: str):
    """Predict emotion from an audio file."""

    model, processor = load_model()

    # Load audio at 16 kHz
    speech, sample_rate = librosa.load(
        audio_path,
        sr=16000,
        mono=True
    )

    if len(speech) < 8000:
        raise ValueError("Audio must be at least 0.5 seconds.")

    # Limit audio to 15 seconds
    speech = speech[:16000 * 15]

    if np.max(np.abs(speech)) < 1e-5:
        raise ValueError("Audio is silent.")

    # Extract audio features
    inputs = processor(
        speech,
        sampling_rate=16000,
        return_tensors="pt",
        padding=True
    )

    inputs = {
        key: value.to(DEVICE)
        for key, value in inputs.items()
    }

    # Model inference
    with torch.inference_mode():
        outputs = model(**inputs)

        probabilities = torch.softmax(
            outputs.logits,
            dim=-1
        )[0]

    predicted_index = torch.argmax(probabilities).item()

    raw_label = model.config.id2label[predicted_index]

    emotion_map = {
        "neu": "neutral",
        "hap": "happy",
        "ang": "angry",
        "sad": "sad"
    }

    emotion = emotion_map.get(
        raw_label.lower(),
        raw_label.lower()
    )

    confidence = probabilities[predicted_index].item()

    return {
        "emotion": emotion,
        "confidence": round(confidence, 4),
        "model": MODEL_NAME,
        "device": str(DEVICE),
        "all_scores": {
            emotion_map.get(label.lower(), label.lower()):
                round(probabilities[index].item(), 4)
            for index, label in model.config.id2label.items()
        }
    }