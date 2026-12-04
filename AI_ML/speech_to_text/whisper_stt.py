
from faster_whisper import WhisperModel

MODEL_NAME = "small"

_model = None


def load_model():
    global _model

    if _model is None:
        print("Loading Whisper STT model...")

        _model = WhisperModel(
            MODEL_NAME,
            device="cpu",
            compute_type="int8"
        )

        print("Whisper loaded successfully!")

    return _model


def transcribe_audio(audio_path: str, language=None):

    model = load_model()

    segments, info = model.transcribe(
        audio_path,
        language=language,
        task="transcribe",
        beam_size=5,
        vad_filter=True
    )

    text = " ".join(
        segment.text.strip()
        for segment in segments
    )

    return {
        "transcript": text,
        "detected_language": info.language,
        "language_probability": round(
            info.language_probability, 4
        ),
        "model": MODEL_NAME
    }
