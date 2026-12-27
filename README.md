# NeuralChess

A browser-based neural chess project targeting Chrome and Firefox.

## Current status

NeuralChess now has:
- Chrome and Firefox extension builds.
- A deterministic chess-rules core with automated tests.
- An 18-plane neural input encoder and 20,480-action policy contract.
- ONNX Runtime Web inference with WebGPU-first and WASM fallback.
- A standalone playable board with clock controls and cancellable AI turns.
- A PyTorch residual-attention policy/value model, supervised training, neural self-play, and evaluation scripts.
- A first real prototype checkpoint exported to ONNX and packaged with a SHA-256-validated model manifest.
- IndexedDB opt-in local experience storage and CI checks for both browser packages.

**Model maturity:** the current checkpoint is a working prototype trained from a deliberately small Lichess sample (500 sampled games), followed by a short self-play run. ONNX export and CPU inference were validated. A smoke match against random legal moves completed, but this is not an Elo rating or evidence of competitive strength. The model still needs larger-scale training, stronger evaluation, calibration, and low-memory device benchmarks.

The current build artifacts are engineering/test builds. Mozilla signing and public add-on publication are intentionally deferred until the engine and browser integration are more complete.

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
```

Chrome and Firefox packages are generated under `dist/chrome` and `dist/firefox`.

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
