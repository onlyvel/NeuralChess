# Architecture

## Runtime flow

1. Read the current position and authoritative clock source.
2. Validate position state and generate legal moves using the rules core.
3. Encode board, game history, clock, and context for neural inference.
4. Policy proposes candidate moves; Value estimates outcome probabilities.
5. Human-behaviour and time-allocation heads model attention, uncertainty, and thinking budget.
6. Select a legal move and return it to the standalone board or an explicitly supported integration.

## Non-negotiable boundaries

- No Stockfish, NNUE, Stockfish-derived model, evaluation, or search code.
- No handcrafted material/positional evaluation and no alpha-beta.
- Deterministic chess rules are allowed only for legality, state transitions, and terminal rules.
- Human-like mistakes emerge from learned limitations and uncertainty, never a fixed/random blunder schedule.
- Online integrations must not act as concealed assistance in competitive human-vs-human games.

## Planned model

Compact ResNet backbone + attention/Transformer context encoder + Policy/Value heads. Training uses PyTorch, self-play, and curated public human-game data where licensing permits. Browser inference uses ONNX Runtime Web with WebGPU and WASM fallback.
