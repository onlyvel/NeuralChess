# NeuralChess

A browser-based neural chess project targeting Chrome and Firefox.

## Current status

The repository contains the extension shell, deterministic chess rules, neural model contracts, browser inference runtime, standalone board, adaptive clock orchestration, and the complete Phase 7a–7c training code: bounded Lichess data acquisition, supervised policy/value training, neural self-play, and strength sanity evaluation.

**Important:** training scripts are implemented, but a real trained checkpoint has not yet been produced and validated. NeuralChess is not yet a fully playable neural engine.

## Training data and model

NeuralChess uses the official [Lichess Open Database](https://database.lichess.org/) standard rated games under CC0. The bounded downloader uses reservoir sampling, filters standard games, and removes player usernames from exported PGNs.

See [training/README.md](training/README.md) for the complete Phase 7a–7c workflow and commands.

## Build

```bash
npm install
npm run check
```

Chrome and Firefox packages are generated under `dist/chrome` and `dist/firefox`.

## Fair play

NeuralChess is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.
