
import torch
from TTS.api import TTS
from pathlib import Path

MODEL_NAME = "tts_models/multilingual/multi-dataset/xtts_v2"

BASE_DIR = Path(__file__).resolve().parent
SAMPLES_DIR = BASE_DIR / "samples"

SPEAKER_WAVS = [
    str(SAMPLES_DIR / "indian_hindi.wav"),
    str(SAMPLES_DIR / "indian_english.wav"),
    str(SAMPLES_DIR / "indian_hinglish.wav")
]

device = "cuda" if torch.cuda.is_available() else "cpu"

_tts = None


def load_model():
    global _tts

    if _tts is None:
        print(f"Loading XTTS-v2 on {device}...")
        _tts = TTS(MODEL_NAME).to(device)
        print("XTTS-v2 loaded successfully!")

    return _tts


def generate_speech(text: str, language: str, output_path: str):

    if not text.strip():
        raise ValueError("Text cannot be empty")

    if language not in ["hi", "en"]:
        raise ValueError("Language must be 'hi' or 'en'")

    for audio in SPEAKER_WAVS:
        if not Path(audio).exists():
            raise FileNotFoundError(f"Voice sample missing: {audio}")

    model = load_model()

    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)

    model.tts_to_file(
        text=text,
        file_path=str(output),
        speaker_wav=SPEAKER_WAVS,
        language=language
    )

    return str(output)
