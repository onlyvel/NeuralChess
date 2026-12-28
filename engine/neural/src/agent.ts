import { ChessCore, type LegalMove } from "../../core/src/index.js";
import { normalizedPolicyEntropy, rankLegalPolicy, samplePolicy, selectTopPolicy } from "../../human-model/src/index.js";
import type { HumanStyleProfile } from "../../human-model/src/types.js";
import { encodePosition, policyIndexForMove } from "./encoding.js";
import type { NeuralModel } from "./types.js";

export interface NeuralDecision {
  move: LegalMove;
  bestMove: LegalMove;
  value: number;
  entropy: number;
  confidence: number;
  policyIndex: number;
  selectedProbability: number;
  bestPolicyIndex: number;
}

/** Runs one forward pass and selects only a rules-core-approved move. */
export async function decideNeuralMove(
  core: ChessCore,
  model: NeuralModel,
  profile?: HumanStyleProfile
): Promise<NeuralDecision> {
  const encoded = encodePosition(core);
  const output = await model.predict(encoded.input);
  if (output.policyLogits.length !== encoded.legalMask.length) {
    throw new RangeError("Model policy head must contain exactly 20,480 logits.");
  }
  const ranking = rankLegalPolicy(
    output.policyLogits,
    encoded.legalPolicyIndices,
    profile?.temperature ?? 1
  );
  const bestPolicyIndex = selectTopPolicy(ranking);
  const policyIndex = profile
    ? samplePolicy(ranking, profile.topP)
    : bestPolicyIndex;
  if (policyIndex === null || bestPolicyIndex === null) {
    throw new Error("No legal neural action is available.");
  }

  const legalMoves = core.legalMoves();
  const candidate = legalMoves.find(
    (move) => policyIndexForMove(move, encoded.sideToMove) === policyIndex
  );
  const bestCandidate = legalMoves.find(
    (move) => policyIndexForMove(move, encoded.sideToMove) === bestPolicyIndex
  );
  if (!candidate || !bestCandidate) throw new Error("Neural policy selected an action outside the legal move list.");

  return {
    move: candidate,
    bestMove: bestCandidate,
    value: output.value,
    entropy: normalizedPolicyEntropy(ranking),
    confidence: ranking[0]?.probability ?? 0,
    policyIndex,
    selectedProbability: ranking.find((item) => item.policyIndex === policyIndex)?.probability ?? 0,
    bestPolicyIndex
  };
}
