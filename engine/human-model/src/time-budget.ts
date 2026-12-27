import type { HumanStyleProfile, TimeBudgetContext, TimeBudgetResult } from "./types.js";

export const DEFAULT_HUMAN_STYLE: HumanStyleProfile = {
  temperature: 1,
  topP: 0.9,
  baseThinkShare: 0.055,
  uncertaintyWeight: 0.12,
  complexityWeight: 0.09,
  phaseTimeMultiplier: 1,
  minimumThinkMs: 40,
  maximumThinkShare: 0.28
};

/**
 * Allocates a bounded portion of the clock using neural-policy uncertainty,
 * legal-choice count, increment, and a learned phase multiplier.
 * It does not evaluate chess material or search future positions.
 */
export function allocateThinkingTime(
  context: TimeBudgetContext,
  profile: HumanStyleProfile = DEFAULT_HUMAN_STYLE
): TimeBudgetResult {
  const remaining = Math.max(0, context.remainingMs);
  const increment = Math.max(0, context.incrementMs);
  if (remaining === 0) {
    return { thinkMs: 0, reserveMs: 0, complexity: 0, uncertainty: 0 };
  }

  const entropy = clamp(context.policyEntropy, 0, 1);
  const choices = Math.max(1, context.legalMoveCount);
  const choiceComplexity = clamp(Math.log(choices) / Math.log(80), 0, 1);
  const complexity = clamp(entropy * 0.7 + choiceComplexity * 0.3, 0, 1);
  const uncertainty = clamp(1 - Math.abs(clamp(context.value, -1, 1)), 0, 1);
  const phaseMultiplier = clamp(
    context.phaseTimeMultiplier ?? profile.phaseTimeMultiplier,
    0.5,
    1.8
  );

  const requestedShare = (
    profile.baseThinkShare +
    profile.uncertaintyWeight * uncertainty +
    profile.complexityWeight * complexity
  ) * phaseMultiplier;

  const safeShare = clamp(requestedShare, 0.015, profile.maximumThinkShare);
  const availableWithIncrement = remaining + increment;
  const reserveMs = Math.max(0, remaining * (1 - profile.maximumThinkShare));
  const thinkMs = Math.min(
    remaining,
    Math.max(
      Math.min(profile.minimumThinkMs, remaining),
      Math.floor(Math.min(remaining * profile.maximumThinkShare, availableWithIncrement * safeShare))
    )
  );

  return {
    thinkMs,
    reserveMs: Math.max(reserveMs, remaining - thinkMs),
    complexity,
    uncertainty
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  if (!Number.isFinite(value)) return minimum;
  return Math.max(minimum, Math.min(maximum, value));
}
