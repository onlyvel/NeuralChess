export interface HumanStyleProfile {
  /** Policy temperature learned from the player's training corpus. */
  temperature: number;
  /** Nucleus probability cap for future stochastic policy sampling. */
  topP: number;
  /** Baseline share of available clock allocated to this move. */
  baseThinkShare: number;
  /** Learned sensitivity to policy uncertainty. */
  uncertaintyWeight: number;
  /** Learned sensitivity to legal-choice complexity. */
  complexityWeight: number;
  /** Learned multiplier for the model's game-phase estimate. */
  phaseTimeMultiplier: number;
  /** Hard safety bounds for a single move. */
  minimumThinkMs: number;
  maximumThinkShare: number;
}

export interface PolicyRanking {
  policyIndex: number;
  probability: number;
}

export interface TimeBudgetContext {
  remainingMs: number;
  incrementMs: number;
  legalMoveCount: number;
  policyEntropy: number;
  value: number;
  phaseTimeMultiplier?: number;
}

export interface TimeBudgetResult {
  thinkMs: number;
  reserveMs: number;
  complexity: number;
  uncertainty: number;
}
