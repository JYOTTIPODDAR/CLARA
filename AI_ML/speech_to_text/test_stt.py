
import json
from pathlib import Path

from whisper_stt import transcribe_audio


SAMPLES = Path(__file__).parent / "samples"

for filename in ["hindi.wav", "english.wav", "hinglish.wav"]:

    audio_path = SAMPLES / filename

    print(f"\nTesting: {filename}")

    result = transcribe_audio(str(audio_path))

    print(json.dumps(
        result,
        indent=4,
        ensure_ascii=False
    ))
