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

## Implemented phases

- **Phase 1 — Extension shell:** separate Chrome and Firefox Manifest V3 packages, popup, options, background messaging, and local preference storage.
- **Phase 2 — Chess rules core:** deterministic legal move generation, special moves, FEN/PGN, undo, terminal states, and automated tests. No position evaluation or search.
- **Phase 3 — Neural contract and encoding:** 18-plane position tensors, side-to-move canonical orientation, 20,480-action policy mapping, promotion slots, and rules-derived legal masks.
- **Phase 4 — Browser inference runtime:** ONNX Runtime Web worker, WebGPU-first/WASM fallback, and bundled WASM runtime assets.
- **Phase 5 — Standalone board:** interactive legal-move board, Bullet/Blitz/Rapid/Custom clocks, and game reset controls.
- **Phase 6 — Neural decision orchestration:** legal policy ranking, uncertainty-aware time budgeting, and cancellable turns.
- **Phase 7a — Training pipeline:** compact PyTorch residual-attention model, streaming PGN dataset, supervised policy/value training, and ONNX export scripts.
- **Phase 8a — Model infrastructure:** versioned manifest contract, manifest validation, opt-in IndexedDB experience storage, and held-out evaluation script.

Phases 3–4 do not yet include trained weights or a playable neural engine. The extension must not claim the engine is ready until a trained model is integrated and validated.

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
| `engine/neural` | Neural model contracts and position/action encoding |
| `engine/human-model` | Learned human-like attention and decision behaviour |
| `engine/autopilot` | AI turn orchestration and time management |
| `training` | PyTorch datasets, self-play, training, and evaluation |
| `runtime` | ONNX Runtime Web, WebGPU/WASM, and workers |
| `models` | Model metadata and version manifests; large weights are distributed separately |
| `docs` | Architecture, decisions, and development notes |

## Neural approach

The intended model is a compact residual convolutional network with an attention/context block and policy/value heads. Reinforcement learning and self-play will improve the model over time. The chess core is responsible for rules and legal moves; it must not contain a handcrafted positional evaluator or classical alpha-beta search.

## Fair-play boundary

Website integrations must respect each site's rules and APIs. The extension is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.

## License

Not selected yet.
