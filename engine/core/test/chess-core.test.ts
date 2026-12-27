import { describe, expect, it } from "vitest";
import { ChessCore, ChessCoreError, STANDARD_START_FEN } from "../src/index.js";

describe("ChessCore", () => {
  it("starts from the standard position with 20 legal moves", () => {
    const game = new ChessCore();
    expect(game.fen).toBe(STANDARD_START_FEN);
    expect(game.legalMoves()).toHaveLength(20);
    expect(game.turn).toBe("w");
  });

  it("applies moves, records SAN history, and supports undo", () => {
    const game = new ChessCore();
    expect(game.play({ from: "e2", to: "e4" }).san).toBe("e4");
    expect(game.playSan("e5").san).toBe("e5");
    expect(game.history).toEqual(["e4", "e5"]);
    expect(game.undo()?.san).toBe("e5");
    expect(game.turn).toBe("b");
  });

  it("rejects illegal moves without changing the position", () => {
    const game = new ChessCore();
    const before = game.fen;
    expect(() => game.play({ from: "e2", to: "e5" })).toThrow(ChessCoreError);
    expect(game.fen).toBe(before);
  });

  it("supports castling on both sides when legal", () => {
    const game = new ChessCore("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const moves = game.legalMoves("e1").map((move) => move.to);
    expect(moves).toContain("g1");
    expect(moves).toContain("c1");
    game.play({ from: "e1", to: "g1" });
    expect(game.getPiece("f1")).toEqual({ color: "w", type: "r" });
    expect(game.getPiece("g1")).toEqual({ color: "w", type: "k" });
  });

  it("supports en passant", () => {
    const game = new ChessCore("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
    expect(game.legalMoves("e5").some((move) => move.to === "d6" && move.flags.includes("e"))).toBe(true);
    game.play({ from: "e5", to: "d6" });
    expect(game.getPiece("d5")).toBeNull();
    expect(game.getPiece("d6")).toEqual({ color: "w", type: "p" });
  });

  it("supports all four promotion choices", () => {
    for (const promotion of ["q", "r", "b", "n"] as const) {
      const game = new ChessCore("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
      const move = game.play({ from: "a7", to: "a8", promotion });
      expect(move.promotion).toBe(promotion);
      expect(game.getPiece("a8")).toEqual({ color: "w", type: promotion });
    }
  });

  it("detects checkmate and winner", () => {
    const game = new ChessCore();
    for (const san of ["f3", "e5", "g4", "Qh4#"]) game.playSan(san);
    expect(game.status.checkmate).toBe(true);
    expect(game.status.gameOver).toBe(true);
    expect(game.status.winner).toBe("b");
  });

  it("detects stalemate", () => {
    const game = new ChessCore("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(game.status.stalemate).toBe(true);
    expect(game.status.drawReason).toBe("stalemate");
  });

  it("detects threefold repetition", () => {
    const game = new ChessCore();
    for (const san of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]) {
      game.playSan(san);
    }
    expect(game.status.draw).toBe(true);
    expect(game.status.drawReason).toBe("threefold-repetition");
  });

  it("detects the fifty-move rule", () => {
    const game = new ChessCore("4k3/8/8/8/8/8/8/R3K3 w - - 100 51");
    expect(game.status.draw).toBe(true);
    expect(game.status.drawReason).toBe("fifty-move-rule");
  });

  it("detects insufficient material", () => {
    const game = new ChessCore("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    expect(game.status.draw).toBe(true);
    expect(game.status.drawReason).toBe("insufficient-material");
  });

  it("loads FEN and resets to the standard start", () => {
    const game = new ChessCore();
    game.loadFen("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    expect(game.getPiece("e8")).toEqual({ color: "b", type: "k" });
    game.reset();
    expect(game.fen).toBe(STANDARD_START_FEN);
  });

  it("rejects malformed FEN", () => {
    expect(() => new ChessCore("not-a-fen")).toThrow(ChessCoreError);
  });
});
