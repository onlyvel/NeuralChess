# NeuralChess

A browser-based neural chess project targeting Chrome and Firefox.

## Current status

The repository contains the extension shell, deterministic chess rules, neural model contracts, browser inference runtime, standalone board, adaptive clock orchestration, and the complete Phase 7a–7c training code: bounded Lichess data acquisition, supervised policy/value training, neural self-play, and strength sanity evaluation.

**Important:** training scripts are implemented, but a real trained checkpoint has not yet been produced and validated. NeuralChess is not yet a fully playable neural engine.

## Train the model

A mobile-friendly Google Colab notebook is provided for the full Phase 7 workflow:

[Open NeuralChess Phase 7 Training in Google Colab](https://colab.research.google.com/github/onlyvel/NeuralChess/blob/main/training/NeuralChess_Phase7_Training.ipynb)

It downloads a bounded Lichess CC0 sample, runs supervised training, self-play, held-out evaluation, ONNX export, and creates a model candidate archive. Free GPU availability and runtime limits are controlled by Google and are not guaranteed.

See [training/README.md](training/README.md) for details and manual commands.

## Build

```bash
npm install
npm run check
```

Chrome and Firefox packages are generated under `dist/chrome` and `dist/firefox`.

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
