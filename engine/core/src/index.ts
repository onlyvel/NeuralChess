import { Chess, type Move, type Square } from "chess.js";
import type {
  DrawReason,
  GameStatus,
  LegalMove,
  MoveInput,
  PieceAtSquare
} from "./types.js";

export * from "./types.js";

export const STANDARD_START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export class ChessCoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChessCoreError";
  }
}

/**
 * Deterministic chess rules facade.
 *
 * This module deliberately contains no position evaluation, move search,
 * engine-strength logic, or move-ranking heuristics.
 */
export class ChessCore {
  private game: Chess;

  constructor(fen: string = STANDARD_START_FEN) {
    try {
      this.game = new Chess(fen);
    } catch (error) {
      throw new ChessCoreError(
        error instanceof Error ? error.message : "Invalid FEN position."
      );
    }
  }

  get fen(): string {
    return this.game.fen();
  }

  get pgn(): string {
    return this.game.pgn();
  }

  get turn(): "w" | "b" {
    return this.game.turn();
  }

  get history(): string[] {
    return this.game.history();
  }

  get board(): (PieceAtSquare | null)[][] {
    return this.game.board().map((rank) =>
      rank.map((piece) =>
        piece ? { color: piece.color, type: piece.type } : null
      )
    );
  }

  getPiece(square: Square): PieceAtSquare | null {
    const piece = this.game.get(square);
    return piece ? { color: piece.color, type: piece.type } : null;
  }

  legalMoves(square?: Square): LegalMove[] {
    const moves = this.game.moves({
      ...(square ? { square } : {}),
      verbose: true
    });
    return moves.map((move) => this.toLegalMove(move));
  }

  play(input: MoveInput): LegalMove {
    try {
      const move = this.game.move(input);
      return this.toLegalMove(move);
    } catch (error) {
      throw new ChessCoreError(
        error instanceof Error ? error.message : "Illegal chess move."
      );
    }
  }

  playSan(san: string): LegalMove {
    try {
      return this.toLegalMove(this.game.move(san));
    } catch (error) {
      throw new ChessCoreError(
        error instanceof Error ? error.message : "Invalid SAN move."
      );
    }
  }

  undo(): LegalMove | null {
    const move = this.game.undo();
    return move ? this.toLegalMove(move) : null;
  }

  reset(): void {
    this.game.reset();
  }

  loadFen(fen: string): void {
    try {
      this.game.load(fen);
    } catch (error) {
      throw new ChessCoreError(
        error instanceof Error ? error.message : "Invalid FEN position."
      );
    }
  }

  isSquareAttacked(square: Square, by: "w" | "b"): boolean {
    return this.game.isAttacked(square, by);
  }

  get status(): GameStatus {
    const checkmate = this.game.isCheckmate();
    const stalemate = this.game.isStalemate();
    const threefold = this.game.isThreefoldRepetition();
    const fiftyMove = this.game.isDrawByFiftyMoves();
    const insufficient = this.game.isInsufficientMaterial();
    const draw = this.game.isDraw();
    let drawReason: DrawReason | null = null;

    if (stalemate) drawReason = "stalemate";
    else if (threefold) drawReason = "threefold-repetition";
    else if (fiftyMove) drawReason = "fifty-move-rule";
    else if (insufficient) drawReason = "insufficient-material";
    else if (draw) drawReason = "draw";

    return {
      turn: this.game.turn(),
      inCheck: this.game.isCheck(),
      checkmate,
      stalemate,
      draw,
      gameOver: this.game.isGameOver(),
      winner: checkmate ? (this.game.turn() === "w" ? "b" : "w") : null,
      drawReason
    };
  }

  private toLegalMove(move: Move): LegalMove {
    return {
      color: move.color,
      from: move.from,
      to: move.to,
      piece: move.piece,
      ...(move.captured ? { captured: move.captured } : {}),
      ...(move.promotion ? { promotion: move.promotion } : {}),
      san: move.san,
      lan: move.lan,
      flags: move.flags,
      before: move.before,
      after: move.after
    };
  }
}
