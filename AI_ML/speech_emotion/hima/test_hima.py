from pathlib import Path
import argparse
import json

from hima_model import HimaEmotionModel


def main():
    parser = argparse.ArgumentParser(
        description="Test CLARA multilingual voice emotion with Hima-ASR."
    )
    parser.add_argument(
        "--audio",
        default="sample_hindi.wav",
        help="Audio filename inside speech_emotion/samples/",
    )
    parser.add_argument(
        "--language",
        choices=["hi", "en", "auto"],
        default="auto",
        help="hi=Hindi, en=English, auto=automatic detection",
    )
    parser.add_argument(
        "--style",
        choices=["native", "mixed"],
        default=None,
        help="Transcript style; mixed writes English words in Latin script.",
    )
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parents[1]
    audio_path = project_root / "samples" / args.audio
    language = None if args.language == "auto" else args.language

    model = HimaEmotionModel()
    result = model.predict(
        audio_path=audio_path,
        language=language,
        style=args.style,
    )

    print("\n===== CLARA MULTILINGUAL VOICE ANALYSIS =====")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
