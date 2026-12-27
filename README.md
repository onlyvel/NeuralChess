# NeuralChess

A browser-based neural chess project targeting Chrome and Firefox.

## Current status

The repository contains the extension shell, deterministic chess rules, neural model contracts, browser inference runtime, standalone board, adaptive clock orchestration, and a PyTorch training pipeline. The Lichess dataset acquisition script provides the first reproducible data source.

**Important:** no trained model is currently packaged. The project is not yet a fully playable neural engine.

## Training data

NeuralChess uses the official [Lichess Open Database](https://database.lichess.org/) standard rated games. The exports are CC0. The bounded downloader filters standard rated human games and writes separate training/evaluation PGNs without retaining player usernames.

See [training/README.md](training/README.md) for setup and commands.

## Build

```bash
npm install
npm run check
```

Chrome and Firefox packages are generated under `dist/chrome` and `dist/firefox`.

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
