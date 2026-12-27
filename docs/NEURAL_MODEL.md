# Neural Model Contract

## Responsibility boundary

The chess rules core is authoritative for legal moves and terminal game state. The neural model receives an encoded position and predicts a policy distribution plus a value estimate. The rules core never scores a position.

## Tensor and action schema

Input is float32 NCHW [1, 18, 8, 8]. The channel definition is maintained in `engine/neural/README.md` and exported constants. Positions are rotated 180 degrees for black to move so the network always sees the current side as friendly.

Policy has 20,480 outputs: from-square × to-square × promotion-slot. The five promotion slots are none, queen, rook, bishop, knight. A legal mask from `ChessCore.legalMoves()` must be applied before selecting an action. The model cannot make an illegal move.

The value scalar is from the current side-to-move perspective, in [-1, 1].

## Non-goals

- No handcrafted material or positional evaluation.
- No alpha-beta or classical search.
- No Stockfish or NNUE dependency.
- No fabricated strength claims before training and held-out evaluation.
