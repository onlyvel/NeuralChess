import type { PolicyRanking } from "./types.js";

export function rankLegalPolicy(
  logits: Float32Array,
  legalIndices: readonly number[],
  temperature = 1
): PolicyRanking[] {
  if (legalIndices.length === 0) return [];
  if (!Number.isFinite(temperature) || temperature <= 0) {
    throw new RangeError("Policy temperature must be greater than zero.");
  }
  const unique = [...new Set(legalIndices)];
  for (const index of unique) {
    if (!Number.isInteger(index) || index < 0 || index >= logits.length) {
      throw new RangeError("Legal policy index is outside the model output.");
    }
  }
  const maxLogit = Math.max(...unique.map((index) => logits[index] / temperature));
  const weights = unique.map((index) => Math.exp(logits[index] / temperature - maxLogit));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return unique
    .map((policyIndex, position) => ({
      policyIndex,
      probability: total > 0 ? weights[position] / total : 1 / unique.length
    }))
    .sort((a, b) => b.probability - a.probability);
}

export function normalizedPolicyEntropy(ranking: readonly PolicyRanking[]): number {
  if (ranking.length <= 1) return 0;
  const entropy = -ranking.reduce((sum, item) => {
    if (item.probability <= 0) return sum;
    return sum + item.probability * Math.log(item.probability);
  }, 0);
  return Math.max(0, Math.min(1, entropy / Math.log(ranking.length)));
}

/** Deterministic analysis choice: always returns the top-ranked legal action. */
export function selectTopPolicy(ranking: readonly PolicyRanking[]): number | null {
  return ranking[0]?.policyIndex ?? null;
}

/**
 * Samples only from the highest-ranked legal actions covering topP probability.
 * This creates controlled personality variation without inventing illegal moves.
 */
export function samplePolicy(
  ranking: readonly PolicyRanking[],
  topP = 1,
  random: () => number = Math.random
): number | null {
  if (ranking.length === 0) return null;
  if (!Number.isFinite(topP) || topP <= 0 || topP > 1) {
    throw new RangeError("topP must be in the interval (0, 1].");
  }
  const nucleus: PolicyRanking[] = [];
  let cumulative = 0;
  for (const item of ranking) {
    if (!Number.isFinite(item.probability) || item.probability < 0) continue;
    nucleus.push(item);
    cumulative += item.probability;
    if (cumulative >= topP) break;
  }
  if (nucleus.length === 0) return null;
  const total = nucleus.reduce((sum, item) => sum + item.probability, 0);
  if (total <= 0) return nucleus[0]?.policyIndex ?? null;
  const draw = Math.min(0.999999999, Math.max(0, random())) * total;
  let cursor = 0;
  for (const item of nucleus) {
    cursor += item.probability;
    if (draw < cursor) return item.policyIndex;
  }
  return nucleus[nucleus.length - 1]?.policyIndex ?? null;
}
