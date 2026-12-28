import type { ModelBackend, NeuralModelOutput } from "../../engine/neural/src/types.js";

export type WorkerRequest =
  | { id: number; type: "INIT"; modelData: ArrayBuffer }
  | { id: number; type: "PREDICT"; input: Float32Array }
  | { id: number; type: "DISPOSE" };

export type WorkerResponse =
  | { id: number; type: "READY"; backend: ModelBackend; modelVersion: string }
  | { id: number; type: "PREDICTION"; output: NeuralModelOutput }
  | { id: number; type: "DISPOSED" }
  | { id: number; type: "ERROR"; message: string };
