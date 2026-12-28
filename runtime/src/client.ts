import type { ModelBackend, NeuralModel, NeuralModelOutput } from "../../engine/neural/src/types.js";
import type { WorkerRequest, WorkerResponse } from "./protocol.js";

interface PendingRequest {
  resolve(value: WorkerResponse): void;
  reject(error: Error): void;
}

export class NeuralInferenceClient implements NeuralModel {
  readonly backend: ModelBackend;
  readonly modelVersion: string;
  private readonly worker: Worker;
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private disposed = false;

  private constructor(
    worker: Worker,
    backend: ModelBackend,
    modelVersion: string
  ) {
    this.worker = worker;
    this.backend = backend;
    this.modelVersion = modelVersion;
    this.worker.addEventListener("message", this.onMessage);
    this.worker.addEventListener("error", this.onWorkerError);
  }

  static async load(
    workerUrl: string,
    _modelUrl: string,
    modelVersion: string,
    modelBytes: Uint8Array
  ): Promise<NeuralInferenceClient> {
    const worker = new Worker(workerUrl, { type: "module", name: "neuralchess-inference" });
    const ready = new Promise<WorkerResponse>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Neural model initialization timed out after 30 seconds. Reload the Chess.com analysis page and try again.")), 30_000);
      const handler = (event: MessageEvent<WorkerResponse>) => {
        if (event.data.id !== 0) return;
        clearTimeout(timeout);
        worker.removeEventListener("message", handler);
        if (event.data.type === "ERROR") reject(new Error(event.data.message));
        else resolve(event.data);
      };
      worker.addEventListener("message", handler);
      worker.addEventListener("error", (event) => {
        clearTimeout(timeout);
        reject(new Error(event.message || "Neural inference worker failed to start."));
      }, { once: true });
    });

    try {
      const request: WorkerRequest = { id: 0, type: "INIT", modelData: modelBytes.buffer };
      worker.postMessage(request, [modelBytes.buffer]);
      const response = await ready;
      if (response.type !== "READY") throw new Error("Inference worker did not become ready.");
      return new NeuralInferenceClient(worker, response.backend, modelVersion);
    } catch (error) {
      worker.terminate();
      throw error;
    }
  }

  async predict(input: Float32Array): Promise<NeuralModelOutput> {
    if (this.disposed) throw new Error("Inference client has been disposed.");
    if (input.length !== 18 * 8 * 8) {
      throw new RangeError("NeuralChess input must contain 18 × 8 × 8 float values.");
    }
    const response = await this.request(
      { id: this.nextId++, type: "PREDICT", input },
      [input.buffer]
    );
    if (response.type !== "PREDICTION") throw new Error("Unexpected inference response.");
    return response.output;
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    try {
      await this.request({ id: this.nextId++, type: "DISPOSE" });
    } finally {
      this.worker.removeEventListener("message", this.onMessage);
      this.worker.removeEventListener("error", this.onWorkerError);
      this.worker.terminate();
      for (const item of this.pending.values()) item.reject(new Error("Inference client disposed."));
      this.pending.clear();
    }
  }

  private request(
    message: WorkerRequest,
    transfer: Transferable[] = []
  ): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      this.pending.set(message.id, { resolve, reject });
      this.worker.postMessage(message, transfer);
    });
  }

  private readonly onMessage = (event: MessageEvent<WorkerResponse>): void => {
    const response = event.data;
    const pending = this.pending.get(response.id);
    if (!pending) return;
    this.pending.delete(response.id);
    if (response.type === "ERROR") pending.reject(new Error(response.message));
    else pending.resolve(response);
  };

  private readonly onWorkerError = (event: ErrorEvent): void => {
    const error = new Error(event.message || "Neural inference worker failed.");
    for (const item of this.pending.values()) item.reject(error);
    this.pending.clear();
  };
}
