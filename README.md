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
| `models` | Model metadata and version manifests (large weights are distributed separately) |
| `docs` | Architecture, decisions, and development notes |

## Neural approach

The planned model is a compact ResNet + attention/Transformer encoder with Policy and Value heads. Reinforcement learning and self-play will improve the model over time. The chess core is responsible for rules and legal moves; it must not contain a handcrafted positional evaluator or classical alpha-beta search.

## Development status

**Phase 0 — repository scaffold.** The repository currently contains the project structure and initial engineering conventions. No trained model or playable engine is included yet.

## Development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run typecheck
```

The extension build and model runtime will be added in later phases.

## Fair-play boundary

Website integrations must respect each site's rules and APIs. The extension is intended for standalone play against the AI, learning, and permitted analysis. It must not provide hidden move assistance during competitive games against other people.

## License

Not selected yet.
