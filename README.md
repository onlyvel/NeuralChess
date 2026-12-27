# NeuralChess

A browser-based neural chess project targeting Chrome and Firefox.

## Current status

The repository contains the extension shell, deterministic chess rules, neural model contracts, browser inference runtime, standalone board, adaptive clock orchestration, and the complete Phase 7a–7c training code: bounded Lichess data acquisition, supervised policy/value training, neural self-play, and strength sanity evaluation.

**Important:** training scripts are implemented, but a real trained checkpoint has not yet been produced and validated. NeuralChess is not yet a fully playable neural engine.

## Train the model

A Kaggle notebook is provided for the GPU training workflow:

[Open NeuralChess Phase 7 Training in Kaggle](https://www.kaggle.com/kernels/welcome?src=https://github.com/onlyvel/NeuralChess/blob/main/training/NeuralChess_Kaggle_Training.ipynb)

If needed, import the notebook in Kaggle using **File → Import Notebook → Load from URL** and this source:
`https://github.com/onlyvel/NeuralChess/blob/main/training/NeuralChess_Kaggle_Training.ipynb`

A Google Colab alternative is also available:

[Open NeuralChess Phase 7 Training in Google Colab](https://colab.research.google.com/github/onlyvel/NeuralChess/blob/main/training/NeuralChess_Phase7_Training.ipynb)

The notebooks download a bounded Lichess CC0 sample, run supervised training, self-play, held-out evaluation, ONNX export, and create a model candidate archive. GPU availability, quotas, and session limits are controlled by the providers and are not guaranteed.

See [training/README.md](training/README.md) for setup and manual commands.

## Build

```bash
npm install
npm run check
```

Chrome and Firefox packages are generated under `dist/chrome` and `dist/firefox`.

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
