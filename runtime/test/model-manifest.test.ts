import { describe, expect, it } from "vitest";
import { validateModelManifest } from "../src/model-manifest.js";

const manifest = {
  modelVersion: "0.1.0",
  status: "ready" as const,
  modelUrl: "models/neuralchess.onnx",
  sha256: "a".repeat(64),
  input: { name: "input", shape: [1, 18, 8, 8] as [number, number, number, number] },
  outputs: {
    policy: { name: "policy_logits", shape: [1, 20480] as [number, number] },
    value: { name: "value", shape: [1, 1] as [number, number] }
  }
};

describe("model manifest validation", () => {
  it("accepts the NeuralChess tensor contract", () => {
    expect(validateModelManifest(manifest).modelVersion).toBe("0.1.0");
  });

  it("rejects a ready model without a checksum", () => {
    expect(() => validateModelManifest({ ...manifest, sha256: null })).toThrow(/checksum/);
  });

  it("rejects incompatible input shapes", () => {
    expect(() => validateModelManifest({
      ...manifest,
      input: { name: "input", shape: [1, 12, 8, 8] }
    })).toThrow(/schema/);
  });
});
