# CLARA Speech Emotion (Hindi + English + Hinglish)

This package adds Hima-ASR's speech-to-decision interface for multilingual audio.
It does not replace or modify your existing Wav2Vec2 model.

## 1. Requirements

- Python 3.13 environment used by the current CLARA setup.
- Existing CUDA-enabled PyTorch installation (your terminal previously showed CUDA available).
- `transformers` 5.13 or newer.
- Internet connection for the first model download.
- Audio: 16 kHz, mono, WAV, 1-30 seconds.

The first run downloads model files from Hugging Face (around 1 GB for the ASR weights,
plus decision-head files). The model card says the decision API chooses the available
device automatically. Actual VRAM use depends on precision and runtime.

## 2. Install

Activate the CLARA virtual environment from the project root:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install only the additional packages (do not reinstall torch):

```powershell
python -m pip install -r AI_ML\speech_emotion\requirements-hima.txt
```

Check versions:

```powershell
python -c "import torch, transformers; print('torch', torch.__version__); print('CUDA', torch.cuda.is_available()); print('transformers', transformers.__version__)"
```

## 3. Add recordings

Put your own test files in:

`AI_ML/speech_emotion/samples/`

Use these filenames:
- `sample_hindi.wav`
- `sample_english.wav`
- `sample_hinglish.wav`

Each file should be 1-30 seconds, 16 kHz, mono WAV.
Record consented, non-identifying sample speech for testing.

## 4. Run tests

From the CLARA project root:

Hindi:
```powershell
python AI_ML\speech_emotion\hima\test_hima.py --audio sample_hindi.wav --language hi
```

English:
```powershell
python AI_ML\speech_emotion\hima\test_hima.py --audio sample_english.wav --language en
```

Hinglish / automatic language detection:
```powershell
python AI_ML\speech_emotion\hima\test_hima.py --audio sample_hinglish.wav --language auto --style mixed
```

If your model card/revision does not accept `style` for the decision API, omit `--style mixed`.
The `style` setting is primarily documented for transcription output.

## 5. Existing Wav2Vec2

Move your existing:
- `speech_emotion/model.py` -> `speech_emotion/wav2vec2/model.py`
- `speech_emotion/test_model.py` -> `speech_emotion/wav2vec2/test_model.py`

Keep a backup before moving. Update imports and sample audio paths in that code if needed.
The Wav2Vec2 code is not bundled because it was not present in the uploaded project ZIP.

## 6. Notes

- Hima-ASR supports transcription for Hindi and English and a speech-decision head.
- Hinglish/code-switching must be evaluated with your own representative recordings; do not assume perfect recognition.
- Model outputs are estimates from audio, not a diagnosis of a patient's emotional or medical state.
- Review the model repository's license and Gemma terms before redistribution or deployment:
  https://huggingface.co/Prahaladha/hima-asr
- Do not upload identifiable patient recordings to public GitHub.
