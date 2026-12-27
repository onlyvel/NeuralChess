export const INPUT_PLANES = 18;
export const BOARD_CELLS = 64;
export const PROMOTION_SLOTS = 5;
export const POLICY_SIZE = BOARD_CELLS * BOARD_CELLS * PROMOTION_SLOTS;

export type ModelBackend = "webgpu" | "wasm";

export interface EncodedPosition {
  /** NCHW float tensor: [1, 18, 8, 8]. */
  input: Float32Array;
  /** Legal policy actions represented as indices into the policy head. */
  legalPolicyIndices: number[];
  /** Binary mask matching POLICY_SIZE. */
  legalMask: Uint8Array;
  sideToMove: "w" | "b";
}

export interface NeuralModelOutput {
  /** Raw policy logits; legality masking is applied by the caller. */
  policyLogits: Float32Array;
  /** Expected game outcome from the side-to-move perspective, in [-1, 1]. */
  value: number;
}

export interface NeuralModel {
  readonly backend: ModelBackend;
  readonly modelVersion: string;
  predict(input: Float32Array): Promise<NeuralModelOutput>;
  dispose(): Promise<void>;
}

export interface RankedNeuralMove {
  from: string;
  to: string;
  promotion?: "q" | "r" | "b" | "n";
  policyIndex: number;
  probability: number;
}
