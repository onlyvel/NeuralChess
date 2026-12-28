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

## Mozilla Add-on source submission

This repository contains the human-authored TypeScript, JavaScript, HTML, CSS, Python training code, extension manifest generator, and build configuration used to produce the Firefox add-on. Bundled third-party dependencies are installed from npm during the build and are not copied into this source archive. The ONNX model distributed with the extension is included as a tracked project asset; its training and export code is in `training/`.

### Build environment

- Operating systems: Ubuntu 22.04 or later, Windows 10/11, or macOS 13 or later.
- Node.js: 22.x LTS (minimum supported by this project: 20.11).
- npm: 10.x or later (included with Node.js 22).
- Python: 3.10 or later is required only for the training scripts and training syntax checks; it is not required to build the browser extension.
- Internet access is required during dependency installation.

### Reproduce the Firefox extension

1. Install Node.js 22.x from https://nodejs.org/ (npm is included).
2. Download and extract this source archive, or clone https://github.com/onlyvel/NeuralChess.
3. Open a terminal in the extracted `NeuralChess` directory.
4. Install the project dependencies: `npm install`.
5. Run the tests and TypeScript checks: `npm run check`.
6. Build the Firefox extension: `npm run build:firefox`.
7. The unpacked extension is generated in `dist/firefox/`. The build script writes the Firefox manifest, copies the tracked ONNX model and its manifest, and copies ONNX Runtime WebAssembly assets from the installed npm dependency.
8. To create a ZIP for local testing, run from the repository root: `cd dist/firefox && zip -qr ../../NeuralChess-Firefox.zip .` (on Windows, use the built-in Compress-Archive command or an equivalent ZIP utility).

The build does not require a Mozilla account or signing credentials. Signing for self-distribution is a separate release step handled by the CI workflow when Mozilla API credentials are configured. Do not edit or minify the project source files before review.

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
