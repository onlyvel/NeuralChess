# NeuralChess

A browser-based, neural-network chess project for Chrome and Firefox.

## Project goals

- Neural-only chess decision making: no Stockfish, NNUE, or Stockfish-derived evaluation/search.
- Human-like decision behaviour learned from data, not artificial random blunders.
- Local browser inference with hardware-aware WebGPU/WASM fallback.
- Standalone chessboard and permitted integrations for analysis or play against the AI.
- Configurable Bullet, Blitz, Rapid, and custom time controls.
- Dynamic thinking-time allocation based on the game clock, position uncertainty, and learned behaviour.
- Local experience storage and optional offline/cloud training workflows.

## Phase 1 status: browser extension shell

Separate Manifest V3 packages are generated for Chrome and Firefox. The shell includes a popup, settings page, background runtime messaging, local preference storage, and a GitHub Actions verification workflow. The extension is not yet a playable chess engine.

## Phase 2 status: chess rules core

The deterministic rules layer now provides FEN, board queries, legal moves, move application, SAN/PGN history, undo, check/checkmate/stalemate, and draw detection. Castling, en passant, promotion, pins, and king safety are handled by the rules library. No position evaluation, move search, or move ranking is included.

## Build and test

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run typecheck
npm test
npm run build:all
```

Build output:

- Chrome: `dist/chrome/`
- Firefox: `dist/firefox/`

Load `dist/chrome` as an unpacked extension from `chrome://extensions` with Developer mode enabled. In Firefox desktop, open `about:debugging#/runtime/this-firefox` and load `dist/firefox/manifest.json` as a temporary add-on.

## Architecture

| Area | Responsibility |
| --- | --- |
| `apps/extension` | Chrome and Firefox WebExtensions |
| `engine/core` | Chess rules and legal move validation only |
| `engine/neural` | Neural model interfaces and inference |
| `engine/human-model` | Learned human-like attention and decision behaviour |
| `engine/autopilot` | AI turn orchestration and time management |
| `training` | PyTorch datasets, self-play, training, and evaluation |
| `runtime` | ONNX Runtime Web, WebGPU/WASM, and workers |
| `models` | Model metadata and version manifests; large weights are distributed separately |
| `docs` | Architecture, decisions, and development notes |

## Neural approach

The planned model is a compact ResNet + attention/Transformer encoder with Policy and Value heads. Reinforcement learning and self-play will improve the model over time. The chess core is responsible for rules and legal moves; it must not contain a handcrafted positional evaluator or classical alpha-beta search.

## Fair-play boundary

Website integrations must respect each site's rules and APIs. The extension is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.

## License

Not selected yet.
