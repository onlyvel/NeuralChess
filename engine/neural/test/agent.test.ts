import { describe, expect, it } from "vitest";
import { ChessCore } from "../../core/src/index.js";
import { encodePosition, policyIndexForMove } from "../src/encoding.js";
import { decideNeuralMove } from "../src/agent.js";
import { POLICY_SIZE, type NeuralModel } from "../src/index.js";

describe("neural decision agent", () => {
  it("selects a legal move from neural policy logits", async () => {
    const core = new ChessCore();
    const encoded = encodePosition(core);
    const e4 = core.legalMoves().find((move) => move.from === "e2" && move.to === "e4");
    expect(e4).toBeDefined();
    const logits = new Float32Array(POLICY_SIZE);
    logits[policyIndexForMove(e4!, "w")] = 12;
    const model: NeuralModel = {
      backend: "wasm",
      modelVersion: "test-model",
      predict: async () => ({ policyLogits: logits, value: 0.25 }),
      dispose: async () => undefined
    };
    const decision = await decideNeuralMove(core, model);
    expect(decision.move.from).toBe("e2");
    expect(decision.move.to).toBe("e4");
    expect(encoded.legalPolicyIndices).toContain(decision.policyIndex);
    expect(decision.value).toBe(0.25);
  });

  it("rejects a model with an incompatible policy head", async () => {
    const model: NeuralModel = {
      backend: "wasm",
      modelVersion: "bad-model",
      predict: async () => ({ policyLogits: new Float32Array(4), value: 0 }),
      dispose: async () => undefined
    };
    await expect(decideNeuralMove(new ChessCore(), model)).rejects.toThrow(/20,480/);
  });
});
