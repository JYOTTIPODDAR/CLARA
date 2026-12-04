from pathlib import Path
import soundfile as sf
import librosa


def convert_to_16k_mono_wav(input_path, output_path):
    """Convert an audio file to 16 kHz mono PCM16 WAV for Hima-ASR."""
    source = Path(input_path)
    target = Path(output_path)

    if not source.is_file():
        raise FileNotFoundError(source)

    audio, _ = librosa.load(str(source), sr=16000, mono=True)
    duration = len(audio) / 16000

    if not 1 <= duration <= 30:
        raise ValueError(
            f"Audio must be 1-30 seconds long; received {duration:.2f}s."
        )

    target.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(target), audio, 16000, subtype="PCM_16")
    return str(target)
