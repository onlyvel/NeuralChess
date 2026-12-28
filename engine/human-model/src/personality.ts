import type { HumanStyleProfile } from "./types.js";

/** Play styles change move selection, not the underlying chess rules. */
export type ChessPersonality = "balanced" | "aggressive" | "positional" | "creative" | "tactical";

export interface PersonalityDefinition {
  id: ChessPersonality;
  label: string;
  description: string;
  profile: HumanStyleProfile;
}

/**
 * Initial priors only. These are not claimed to be learned player statistics.
 * The training pipeline can later replace these values with PGN-fitted profiles.
 */
export const PERSONALITY_PROFILES: Record<ChessPersonality, PersonalityDefinition> = {
  balanced: {
    id: "balanced",
    label: "Balanced",
    description: "Usually prefers strong, steady moves.",
    profile: {
      temperature: 0.9, topP: 0.88, baseThinkShare: 0.055,
      uncertaintyWeight: 0.12, complexityWeight: 0.09,
      phaseTimeMultiplier: 1, minimumThinkMs: 40, maximumThinkShare: 0.28
    }
  },
  aggressive: {
    id: "aggressive",
    label: "Aggressive",
    description: "More willing to choose sharp, forcing alternatives.",
    profile: {
      temperature: 1.18, topP: 0.94, baseThinkShare: 0.06,
      uncertaintyWeight: 0.14, complexityWeight: 0.12,
      phaseTimeMultiplier: 1.08, minimumThinkMs: 40, maximumThinkShare: 0.3
    }
  },
  positional: {
    id: "positional",
    label: "Positional",
    description: "More consistent and less exploratory.",
    profile: {
      temperature: 0.72, topP: 0.78, baseThinkShare: 0.052,
      uncertaintyWeight: 0.1, complexityWeight: 0.08,
      phaseTimeMultiplier: 1.12, minimumThinkMs: 45, maximumThinkShare: 0.28
    }
  },
  tactical: {
    id: "tactical",
    label: "Tactical",
    description: "Looks for forcing checks, captures, and attacking continuations when the learned policy supports them.",
    profile: {
      temperature: 0.98, topP: 0.86, baseThinkShare: 0.07,
      uncertaintyWeight: 0.18, complexityWeight: 0.15,
      phaseTimeMultiplier: 1.08, minimumThinkMs: 45, maximumThinkShare: 0.32
    }
  },
  creative: {
    id: "creative",
    label: "Creative",
    description: "Explores a wider range of plausible moves.",
    profile: {
      temperature: 1.35, topP: 0.97, baseThinkShare: 0.065,
      uncertaintyWeight: 0.16, complexityWeight: 0.1,
      phaseTimeMultiplier: 0.95, minimumThinkMs: 35, maximumThinkShare: 0.3
    }
  }
};

export function getPersonalityProfile(id: ChessPersonality): HumanStyleProfile {
  return PERSONALITY_PROFILES[id].profile;
}
