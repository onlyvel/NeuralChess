import { describe, expect, it } from "vitest";
import { ChessCore } from "../../../engine/core/src/index.js";
import {
  buildChessComSnapshotFen,
  parseChessComPieceClass,
  parseChessComSideToMove
} from "../src/chesscom-position.js";

describe("Chess.com board parsing", () => {
  it("normalizes side-to-move values from FEN and clock metadata", () => {
    expect(parseChessComSideToMove("w")).toBe("w");
    expect(parseChessComSideToMove("clock-black")).toBe("b");
    expect(parseChessComSideToMove("unknown")).toBeNull();
  });

  it("parses white and black piece/square class tokens", () => {
    expect(parseChessComPieceClass("piece wP square-52")).toEqual({ square: "e2", piece: "wp" });
    expect(parseChessComPieceClass("piece bK square-58")).toEqual({ square: "e8", piece: "bk" });
    expect(parseChessComPieceClass("piece unknown square-99")).toBeNull();
  });

  it("reconstructs a valid standard-start position snapshot", () => {
    const tokens = [
      "wR square-11", "wN square-21", "wB square-31", "wQ square-41",
      "wK square-51", "wB square-61", "wN square-71", "wR square-81",
      ...Array.from({ length: 8 }, (_, i) => "wP square-" + (i + 1) + "2"),
      ...Array.from({ length: 8 }, (_, i) => "bP square-" + (i + 1) + "7"),
      "bR square-18", "bN square-28", "bB square-38", "bQ square-48",
      "bK square-58", "bB square-68", "bN square-78", "bR square-88"
    ];
    const pieces = tokens.map((token) => parseChessComPieceClass(token)).filter((piece) => piece !== null);
    const fen = buildChessComSnapshotFen(pieces, "w");
    const core = new ChessCore(fen);
    expect(core.fen.split(" ")[0]).toBe("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR");
    expect(core.turn).toBe("w");
    expect(core.legalMoves()).toHaveLength(20);
  });

  it("rejects duplicate squares rather than silently overwriting pieces", () => {
    expect(() => buildChessComSnapshotFen([
      { square: "e4", piece: "wp" },
      { square: "e4", piece: "bk" }
    ], "w")).toThrow(/duplicate/i);
  });
});
