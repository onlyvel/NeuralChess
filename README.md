# NeuralChess

A browser-based neural chess project, currently targeting Firefox only.

## Current status

NeuralChess has:
- A Firefox Manifest V3 extension build and automated GitHub Release packaging.
- A deterministic chess-rules core with automated tests.
- An 18-plane neural input encoder and 20,480-action policy contract.
- ONNX Runtime Web inference with WebGPU-first and WASM fallback.
- A standalone playable board with clock controls and cancellable AI turns.
- A PyTorch residual-attention policy/value model, supervised training, neural self-play, and evaluation scripts.
- A prototype checkpoint exported to ONNX and packaged with a SHA-256-validated model manifest.
- IndexedDB opt-in local experience storage and CI checks for the Firefox package.

**Model maturity:** the current checkpoint is a working prototype trained from a deliberately small Lichess sample (500 sampled games), followed by a short self-play run. ONNX export and CPU inference were validated. A smoke match against random legal moves completed, but this is not an Elo rating or evidence of competitive strength. The model still needs larger-scale training, stronger evaluation, calibration, and low-memory device benchmarks.

The Firefox ZIP is published as a rolling GitHub Release after successful CI on `main`. Mozilla signing and public add-on publication remain separate steps.

## Train and improve the model

A Google Colab notebook is available:

[Open NeuralChess Phase 7 Training in Google Colab](https://colab.research.google.com/github/onlyvel/NeuralChess/blob/main/training/NeuralChess_Phase7_Training.ipynb)

A Kaggle notebook is also available:

[Open NeuralChess Phase 7 Training in Kaggle](https://www.kaggle.com/kernels/welcome?src=https://github.com/onlyvel/NeuralChess/blob/main/training/NeuralChess_Kaggle_Training.ipynb)

Training compute, GPU access, quotas, and session limits depend on the provider. See [training/README.md](training/README.md) for reproducible commands and the current training limitations.

## Build

```bash
npm install
npm run check
npm run build
```

The Firefox package is generated under `dist/firefox`. The CI workflow publishes `NeuralChess-Firefox.zip` to the [GitHub Releases page](https://github.com/onlyvel/NeuralChess/releases).

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
