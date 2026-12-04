
from pathlib import Path
from model import predict_voice_emotion

# Get audio file from the current script folder
BASE_DIR = Path(__file__).resolve().parent
audio_path = BASE_DIR / "sample.wav"

if not audio_path.exists():
    raise FileNotFoundError(
        f"Audio file not found: {audio_path}"
    )

result = predict_voice_emotion(str(audio_path))

print("\n===== CLARA Voice Emotion Result =====")
print("Emotion:", result["emotion"])
print("Confidence:", result["confidence"])
print("Device:", result["device"])
print("All Scores:", result["all_scores"])