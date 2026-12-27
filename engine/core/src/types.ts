import type { Color, PieceSymbol, Square } from "chess.js";

export type ChessColor = Color;
export type ChessPiece = PieceSymbol;
export type ChessSquare = Square;

export interface PieceAtSquare {
  color: ChessColor;
  type: ChessPiece;
}

export interface LegalMove {
  color: ChessColor;
  from: ChessSquare;
  to: ChessSquare;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: ChessPiece;
  san: string;
  lan: string;
  flags: string;
  before: string;
  after: string;
}

export type MoveInput = {
  from: ChessSquare;
  to: ChessSquare;
  promotion?: "q" | "r" | "b" | "n";
};

export type DrawReason =
  | "stalemate"
  | "threefold-repetition"
  | "fifty-move-rule"
  | "insufficient-material"
  | "draw";

export interface GameStatus {
  turn: ChessColor;
  inCheck: boolean;
  checkmate: boolean;
  stalemate: boolean;
  draw: boolean;
  gameOver: boolean;
  winner: ChessColor | null;
  drawReason: DrawReason | null;
}
