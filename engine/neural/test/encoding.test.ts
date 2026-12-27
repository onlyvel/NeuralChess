import { describe, expect, it } from "vitest";
import { ChessCore } from "../../core/src/index.js";
import {
  decodePolicyIndex,
  encodePosition,
  policyIndexForMove
} from "../src/index.js";
import { INPUT_PLANES, POLICY_SIZE } from "../src/types.js";

describe("neural position encoding", () => {
  it("creates the documented tensor and legal action mask", () => {
    const core = new ChessCore();
    const encoded = encodePosition(core);

    expect(encoded.input).toHaveLength(INPUT_PLANES * 64);
    expect(encoded.legalMask).toHaveLength(POLICY_SIZE);
    expect(encoded.legalPolicyIndices).toHaveLength(20);
    expect(encoded.legalPolicyIndices.every((index) => encoded.legalMask[index] === 1)).toBe(true);
  });

  it("encodes pieces from the side-to-move perspective", () => {
    const core = new ChessCore();
    const encoded = encodePosition(core);

    // White's a2 pawn is in friendly pawn plane, square index 48.
    expect(encoded.input[48]).toBe(1);
    expect(encoded.input[6 * 64 + 8]).toBe(1); // Black a7 pawn is enemy pawn.
  });

  it("rotates the board for black to move", () => {
    const core = new ChessCore();
    core.play({ from: "e2", to: "e4" });
    const encoded = encodePosition(core);

    // Black's e7 pawn is now the friendly pawn on canonical e2 (index 52).
    expect(encoded.sideToMove).toBe("b");
    expect(encoded.input[51]).toBe(1);
  });

  it("round-trips ordinary move policy indices", () => {
    const core = new ChessCore();
    const move = core.legalMoves().find((candidate) => candidate.from === "e2" && candidate.to === "e4");
    expect(move).toBeDefined();
    const index = policyIndexForMove(move!, "w");
    expect(decodePolicyIndex(index, "w")).toEqual({ from: "e2", to: "e4" });
  });

  it("keeps all promotion choices in separate policy slots", () => {
    const core = new ChessCore("8/P7/8/8/8/8/8/k6K w - - 0 1");
    const promotions = core.legalMoves().filter((move) => move.from === "a7");
    expect(promotions).toHaveLength(4);

    const decoded = promotions.map((move) =>
      decodePolicyIndex(policyIndexForMove(move, "w"), "w").promotion
    );
    expect(new Set(decoded)).toEqual(new Set(["q", "r", "b", "n"]));
  });

  it("rejects out-of-range policy indices", () => {
    expect(() => decodePolicyIndex(POLICY_SIZE, "w")).toThrow(RangeError);
  });
});
