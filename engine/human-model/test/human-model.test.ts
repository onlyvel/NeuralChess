import { describe, expect, it } from "vitest";
import { normalizedPolicyEntropy, rankLegalPolicy, samplePolicy, selectTopPolicy } from "../src/decision.js";
import { allocateThinkingTime, DEFAULT_HUMAN_STYLE } from "../src/time-budget.js";
import { getPersonalityProfile, PERSONALITY_PROFILES } from "../src/personality.js";

describe("neural policy ranking", () => {
  it("never ranks actions outside the legal mask", () => {
    const ranking = rankLegalPolicy(new Float32Array([9, 4, 100, -2]), [0, 1, 3]);
    expect(ranking.map((item) => item.policyIndex)).not.toContain(2);
    expect(ranking[0]?.policyIndex).toBe(0);
  });
  it("normalizes legal policy probabilities", () => {
    const ranking = rankLegalPolicy(new Float32Array([2, 1, 0]), [0, 1, 2]);
    expect(ranking.reduce((sum, item) => sum + item.probability, 0)).toBeCloseTo(1);
    expect(normalizedPolicyEntropy(ranking)).toBeGreaterThan(0);
    expect(normalizedPolicyEntropy(ranking)).toBeLessThanOrEqual(1);
  });
  it("selects the model's highest-probability legal action", () => {
    const ranking = rankLegalPolicy(new Float32Array([-5, 7, 2]), [0, 1, 2]);
    expect(selectTopPolicy(ranking)).toBe(1);
  });
  it("samples deterministically from a top-p nucleus", () => {
    const ranking = [{ policyIndex: 8, probability: 0.7 }, { policyIndex: 4, probability: 0.2 }, { policyIndex: 2, probability: 0.1 }];
    expect(samplePolicy(ranking, 0.8, () => 0.99)).toBe(4);
    expect(samplePolicy(ranking, 0.7, () => 0.99)).toBe(8);
  });
  it("rejects invalid temperature and nucleus thresholds", () => {
    expect(() => rankLegalPolicy(new Float32Array([1]), [0], 0)).toThrow(RangeError);
    expect(() => samplePolicy([{ policyIndex: 0, probability: 1 }], 0)).toThrow(RangeError);
  });
});

describe("adaptive clock allocation", () => {
  it("never spends more than the remaining clock", () => {
    const result = allocateThinkingTime({ remainingMs: 1500, incrementMs: 0, legalMoveCount: 35, policyEntropy: 0.95, value: 0 });
    expect(result.thinkMs).toBeGreaterThan(0);
    expect(result.thinkMs).toBeLessThanOrEqual(1500);
    expect(result.reserveMs).toBeGreaterThanOrEqual(0);
  });
  it("allocates more time to uncertain and complex positions", () => {
    const simple = allocateThinkingTime({ remainingMs: 120000, incrementMs: 0, legalMoveCount: 4, policyEntropy: 0.05, value: 0.95 });
    const complex = allocateThinkingTime({ remainingMs: 120000, incrementMs: 5, legalMoveCount: 38, policyEntropy: 0.9, value: 0.05 });
    expect(complex.thinkMs).toBeGreaterThan(simple.thinkMs);
  });
  it("preserves a clock reserve under normal conditions", () => {
    const result = allocateThinkingTime({ remainingMs: 60000, incrementMs: 2, legalMoveCount: 20, policyEntropy: 0.6, value: 0.2 }, DEFAULT_HUMAN_STYLE);
    expect(result.thinkMs).toBeLessThan(60000);
    expect(result.reserveMs).toBeGreaterThan(0);
  });
  it("returns zero when the clock is exhausted", () => {
    const result = allocateThinkingTime({ remainingMs: 0, incrementMs: 2, legalMoveCount: 20, policyEntropy: 0.5, value: 0 });
    expect(result.thinkMs).toBe(0);
  });
});

describe("human-style personalities", () => {
  it("exposes the Tactical profile with bounded policy sampling", () => {
    const tactical = getPersonalityProfile("tactical");
    expect(PERSONALITY_PROFILES.tactical.label).toBe("Tactical");
    expect(tactical.temperature).toBeGreaterThan(0);
    expect(tactical.topP).toBeGreaterThan(0);
    expect(tactical.topP).toBeLessThanOrEqual(1);
    expect(tactical.maximumThinkShare).toBeLessThanOrEqual(1);
  });
});
