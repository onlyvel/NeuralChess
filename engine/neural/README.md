# Neural Engine — Phase 3

Phase 3 defines the model contract and deterministic tensor/action encoding. It intentionally does not include a handcrafted evaluator, classical search, Stockfish, or a fake/untrained model pretending to play.

## Input contract

- Tensor: float32 NCHW, shape `[1, 18, 8, 8]`.
- Planes 0–5: friendly pawn, knight, bishop, rook, queen, king.
- Planes 6–11: opponent pawn, knight, bishop, rook, queen, king.
- Planes 12–15: friendly/enemy king-side and queen-side castling rights.
- Plane 16: en-passant target square.
- Plane 17: halfmove clock normalized to [0, 1].
- Black-to-move positions are rotated 180 degrees and encoded from the side-to-move perspective.

## Output contract

- Policy head: 20,480 logits (64 × 64 × 5).
- Promotion slots: none, queen, rook, bishop, knight.
- Value head: one scalar in [-1, 1], from the side-to-move perspective.
- Legal move indices and a binary legal mask are generated exclusively by the chess rules core.

The model contract is designed for a compact residual convolutional network with an attention/context block and policy/value heads. ONNX browser execution and trained weights are separate later phases; this phase does not claim a playable model exists yet.
