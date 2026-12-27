import { ChessCore, type LegalMove } from "../../core/src/index.js";
import { normalizedPolicyEntropy, rankLegalPolicy, selectTopPolicy } from "../../human-model/src/index.js";
import type { HumanStyleProfile } from "../../human-model/src/types.js";
import { encodePosition, policyIndexForMove } from "./encoding.js";
import type { NeuralModel } from "./types.js";

export interface NeuralDecision {
  move: LegalMove;
  value: number;
  entropy: number;
  confidence: number;
  policyIndex: number;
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
  const policyIndex = selectTopPolicy(ranking);
  if (policyIndex === null) throw new Error("No legal neural action is available.");

  const candidate = core.legalMoves().find(
    (move) => policyIndexForMove(move, encoded.sideToMove) === policyIndex
  );
  if (!candidate) throw new Error("Neural policy selected an action outside the legal move list.");

  return {
    move: candidate,
    value: output.value,
    entropy: normalizedPolicyEntropy(ranking),
    confidence: ranking[0]?.probability ?? 0,
    policyIndex
  };
}
