import type { PolicyRanking } from "./types.js";

/**
 * Converts only rules-core-approved policy indices into a probability ranking.
 * Illegal actions never enter the softmax denominator.
 */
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

/** Selects the highest-probability legal move; no scripted random blunders. */
export function selectTopPolicy(ranking: readonly PolicyRanking[]): number | null {
  return ranking[0]?.policyIndex ?? null;
}
