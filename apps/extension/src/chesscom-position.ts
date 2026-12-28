export type ChessComSideToMove = "w" | "b";

export interface ChessComPiece {
  square: string;
  piece: string;
}

const PIECE_CLASS = /\b([wb])([PNBRQK])\b/;
const SQUARE_CLASS = /\bsquare-([1-8])([1-8])\b/;
const PIECE_TYPES: Record<string, string> = {
  P: "p", N: "n", B: "b", R: "r", Q: "q", K: "k"
};

export function parseChessComPieceClass(className: string): ChessComPiece | null {
  const pieceMatch = className.match(PIECE_CLASS);
  const squareMatch = className.match(SQUARE_CLASS);
  if (!pieceMatch || !squareMatch) return null;
  const file = Number(squareMatch[1]);
  const rank = Number(squareMatch[2]);
  if (file < 1 || file > 8 || rank < 1 || rank > 8) return null;
  return {
    square: String.fromCharCode(96 + file) + rank,
    piece: pieceMatch[1] + PIECE_TYPES[pieceMatch[2]]
  };
}

export function buildChessComSnapshotFen(
  pieces: readonly ChessComPiece[],
  turn: ChessComSideToMove
): string {
  const squares = new Map<string, string>();
  for (const item of pieces) {
    if (!/^[a-h][1-8]$/.test(item.square) || !/^[wb][pnbrqk]$/.test(item.piece)) {
      throw new TypeError("Chess.com board contains an invalid piece or square.");
    }
    if (squares.has(item.square)) {
      throw new TypeError("Chess.com board contains duplicate pieces on " + item.square + ".");
    }
    squares.set(item.square, item.piece);
  }
  if (squares.size < 2) throw new TypeError("Chess.com board does not contain enough pieces.");

  const ranks: string[] = [];
  for (let rank = 8; rank >= 1; rank -= 1) {
    let empty = 0;
    let row = "";
    for (let file = 1; file <= 8; file += 1) {
      const square = String.fromCharCode(96 + file) + rank;
      const piece = squares.get(square);
      if (!piece) {
        empty += 1;
        continue;
      }
      if (empty) row += String(empty);
      empty = 0;
      row += piece[0] === "w" ? piece[1].toUpperCase() : piece[1];
    }
    if (empty) row += String(empty);
    ranks.push(row);
  }
  return ranks.join("/") + " " + turn + " - - 0 1";
}

export function parseChessComSideToMove(value: string | null | undefined): ChessComSideToMove | null {
  const normalized = value?.trim().toLowerCase() ?? "";
  if (normalized === "w" || normalized.includes("white") || normalized.includes("clock-white")) return "w";
  if (normalized === "b" || normalized.includes("black") || normalized.includes("clock-black")) return "b";
  return null;
}
