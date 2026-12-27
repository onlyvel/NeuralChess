# NeuralChess Rules Core

A deterministic chess-rules layer used by the neural policy/value runtime.

## Scope

- FEN position loading and serialization.
- Board and piece queries.
- Legal move generation.
- Move application, SAN playback, undo, and PGN access.
- Check/checkmate/stalemate and draw-state detection.
- Castling, en passant, promotion, pins, and king-safety legality.

This layer does **not** evaluate positions, rank moves, search game trees, or choose moves. NeuralChess learns move selection separately.

## API

```ts
import { ChessCore } from "./engine/core/src/index.js";

const game = new ChessCore();
const moves = game.legalMoves();
game.play({ from: "e2", to: "e4" });
console.log(game.fen);
console.log(game.status);
```

The rules implementation uses the maintained open-source `chess.js` rules library. It is not a chess engine and does not use Stockfish or NNUE.
