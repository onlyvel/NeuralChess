import type { Square } from "chess.js";
import { ChessCore, type LegalMove } from "../../core/src/index.js";
import {
  BOARD_CELLS,
  INPUT_PLANES,
  POLICY_SIZE,
  type EncodedPosition
} from "./types.js";

const PIECE_CHANNEL: Record<string, number> = {
  p: 0,
  n: 1,
  b: 2,
  r: 3,
  q: 4,
  k: 5
};

const PROMOTION_SLOT: Record<string, number> = {
  q: 1,
  r: 2,
  b: 3,
  n: 4
};

function squareToCanonicalIndex(square: Square, side: "w" | "b"): number {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const row = 8 - rank;
  const canonicalRow = side === "w" ? row : 7 - row;
  const canonicalFile = side === "w" ? file : 7 - file;
  return canonicalRow * 8 + canonicalFile;
}

function setPlaneCell(
  tensor: Float32Array,
  plane: number,
  cell: number,
  value = 1
): void {
  tensor[plane * BOARD_CELLS + cell] = value;
}

function encodeMove(move: LegalMove, side: "w" | "b"): number {
  const from = squareToCanonicalIndex(move.from, side);
  const to = squareToCanonicalIndex(move.to, side);
  const promotion = move.promotion
    ? PROMOTION_SLOT[move.promotion] ?? 0
    : 0;
  return (from * BOARD_CELLS + to) * 5 + promotion;
}

/**
 * Encodes a position from the current player's perspective.
 * Planes 0-5: friendly P/N/B/R/Q/K; 6-11: enemy pieces.
 * Planes 12-15: friendly/enemy castling rights (king-side, queen-side).
 * Plane 16: en-passant target; plane 17: normalized halfmove clock.
 *
 * This is feature extraction only. It does not evaluate or rank positions.
 */
export function encodePosition(core: ChessCore): EncodedPosition {
  const tensor = new Float32Array(INPUT_PLANES * BOARD_CELLS);
  const fen = core.fen.split(" ");
  const side = core.turn;
  const board = core.board;

  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[row]?.[file];
      if (!piece) continue;

      const absoluteCell = row * 8 + file;
      const cell = side === "w"
        ? absoluteCell
        : (7 - row) * 8 + (7 - file);
      const pieceChannel = PIECE_CHANNEL[piece.type];
      const plane = piece.color === side
        ? pieceChannel
        : 6 + pieceChannel;
      setPlaneCell(tensor, plane, cell);
    }
  }

  const castling = fen[2] ?? "-";
  const ownKingSide = side === "w" ? "K" : "k";
  const ownQueenSide = side === "w" ? "Q" : "q";
  const enemyKingSide = side === "w" ? "k" : "K";
  const enemyQueenSide = side === "w" ? "q" : "Q";
  if (castling.includes(ownKingSide)) tensor.fill(1, 12 * 64, 13 * 64);
  if (castling.includes(ownQueenSide)) tensor.fill(1, 13 * 64, 14 * 64);
  if (castling.includes(enemyKingSide)) tensor.fill(1, 14 * 64, 15 * 64);
  if (castling.includes(enemyQueenSide)) tensor.fill(1, 15 * 64, 16 * 64);

  const enPassant = fen[3];
  if (enPassant && enPassant !== "-") {
    const cell = squareToCanonicalIndex(enPassant as Square, side);
    setPlaneCell(tensor, 16, cell);
  }

  const halfmoveClock = Math.min(Number(fen[4] ?? 0), 100) / 100;
  tensor.fill(halfmoveClock, 17 * 64, 18 * 64);

  const legalMoves = core.legalMoves();
  const legalMask = new Uint8Array(POLICY_SIZE);
  const legalPolicyIndices = legalMoves.map((move) => {
    const index = encodeMove(move, side);
    legalMask[index] = 1;
    return index;
  });

  return {
    input: tensor,
    legalPolicyIndices,
    legalMask,
    sideToMove: side
  };
}

export function policyIndexForMove(
  move: LegalMove,
  side: "w" | "b"
): number {
  return encodeMove(move, side);
}

export function decodePolicyIndex(index: number, side: "w" | "b"): {
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
} {
  if (!Number.isInteger(index) || index < 0 || index >= POLICY_SIZE) {
    throw new RangeError("Policy index is outside the policy head.");
  }

  const slot = index % 5;
  const moveNumber = Math.floor(index / 5);
  const fromCanonical = Math.floor(moveNumber / BOARD_CELLS);
  const toCanonical = moveNumber % BOARD_CELLS;

  const toSquare = (cell: number): Square => {
    const canonicalRow = Math.floor(cell / 8);
    const canonicalFile = cell % 8;
    const row = side === "w" ? canonicalRow : 7 - canonicalRow;
    const file = side === "w" ? canonicalFile : 7 - canonicalFile;
    return `${String.fromCharCode(97 + file)}${8 - row}` as Square;
  };

  const promotions = [undefined, "q", "r", "b", "n"] as const;
  const promotion = promotions[slot];

  return {
    from: toSquare(fromCanonical),
    to: toSquare(toCanonical),
    ...(promotion ? { promotion } : {})
  };
}
