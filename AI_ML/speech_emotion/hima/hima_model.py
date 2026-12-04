from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from huggingface_hub import snapshot_download


class HimaEmotionModel:
    """Lazy wrapper around the official Hima-ASR speech-to-decision API."""

    REPO_ID = "Prahaladha/hima-asr"

    def __init__(self) -> None:
        self._model = None

    def load_model(self):
        if self._model is not None:
            return self._model

        # The official model card exposes its decision head in decide/decide.py.
        repo_path = Path(
            snapshot_download(
                repo_id=self.REPO_ID,
                allow_patterns=["decide/*"],
            )
        )
        decide_dir = str(repo_path / "decide")
        if decide_dir not in sys.path:
            sys.path.insert(0, decide_dir)

        from decide import Hima  # provided by the downloaded model repository

        self._model = Hima("both")
        return self._model

    def predict(
        self,
        audio_path: str | Path,
        language: str | None = None,
        style: str | None = None,
    ) -> dict[str, Any]:
        audio_path = Path(audio_path)
        if not audio_path.is_file():
            raise FileNotFoundError(f"Audio file not found: {audio_path}")

        model = self.load_model()

        questions = [
            {
                "q": "Which emotion best describes the speaker's voice?",
                "options": [
                    "calm", "happy", "sad", "angry",
                    "frustrated", "worried", "confused",
                ],
            },
            {
                "q": "How does the speaker's voice sound?",
                "options": [
                    "soft", "normal", "loud", "shaky",
                    "rushed", "strained",
                ],
            },
        ]

        kwargs = {}
        if language:
            kwargs["language"] = language
        if style:
            kwargs["style"] = style

        # Official API: Hima("both").run(path, questions, language=...)
        result = model.run(str(audio_path), questions, **kwargs)

        decisions = result.get("decisions", [])
        emotion_scores = decisions[0] if len(decisions) > 0 else {}
        tone_scores = decisions[1] if len(decisions) > 1 else {}

        predicted_emotion = (
            max(emotion_scores, key=emotion_scores.get)
            if isinstance(emotion_scores, dict) and emotion_scores
            else None
        )

        return {
            "transcript": result.get("text", ""),
            "emotion": predicted_emotion,
            "emotion_scores": emotion_scores,
            "voice_tone_scores": tone_scores,
            "raw_decisions": decisions,
            "language_requested": language or "auto",
            "note": (
                "Model estimates from voice; not a clinical diagnosis. "
                "Validate on representative Hindi, English and Hinglish recordings."
            ),
        }


# Reuse one instance in a long-running process (e.g. FastAPI).
hima_emotion_model = HimaEmotionModel()
