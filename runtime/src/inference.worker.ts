/// <reference lib="webworker" />
import * as ort from "onnxruntime-web/webgpu";
import type { WorkerRequest, WorkerResponse } from "./protocol.js";

let session: ort.InferenceSession | null = null;
let activeBackend: "webgpu" | "wasm" = "wasm";
let inputName = "";
let policyName = "";
let valueName = "";

const scope = self as unknown as DedicatedWorkerGlobalScope;

function respond(message: WorkerResponse, transfer: Transferable[] = []): void {
  scope.postMessage(message, transfer);
}

async function initialize(id: number, modelData: ArrayBuffer): Promise<void> {
  ort.env.wasm.wasmPaths = new URL("./assets/", scope.location.href).toString();
  ort.env.wasm.numThreads = 1;

  const model = new Uint8Array(modelData);
  if (typeof navigator !== "undefined" && "gpu" in navigator) {
    try {
      session = await ort.InferenceSession.create(model, {
        executionProviders: ["webgpu"],
        graphOptimizationLevel: "all"
      });
      activeBackend = "webgpu";
    } catch {
      session = null;
    }
  }
  if (!session) {
    session = await ort.InferenceSession.create(model, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all"
    });
    activeBackend = "wasm";
  }

  inputName = session.inputNames[0] ?? "input";
  policyName = session.outputNames.find((name) => name.includes("policy")) ?? session.outputNames[0] ?? "policy";
  valueName = session.outputNames.find((name) => name.includes("value")) ?? session.outputNames[1] ?? "value";

  respond({
    id,
    type: "READY",
    backend: activeBackend,
    modelVersion: "manifest-selected"
  });
}

async function predict(id: number, input: Float32Array): Promise<void> {
  if (!session) throw new Error("Neural model has not been initialized.");
  if (input.length !== 18 * 8 * 8) throw new RangeError("Invalid neural input tensor size.");

  const tensor = new ort.Tensor("float32", input, [1, 18, 8, 8]);
  const outputs = await session.run({ [inputName]: tensor });
  const policy = outputs[policyName]?.data;
  const value = outputs[valueName]?.data;

  if (!(policy instanceof Float32Array) || !(value instanceof Float32Array)) {
    throw new Error("ONNX model outputs must be float32 policy and value tensors.");
  }

  const policyLogits = new Float32Array(policy);
  respond({
    id,
    type: "PREDICTION",
    output: { policyLogits, value: Math.max(-1, Math.min(1, value[0] ?? 0)) }
  }, [policyLogits.buffer]);
}

scope.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  void (async () => {
    try {
      if (message.type === "INIT") await initialize(message.id, message.modelData);
      else if (message.type === "PREDICT") await predict(message.id, message.input);
      else if (message.type === "DISPOSE") {
        await session?.release();
        session = null;
        respond({ id: message.id, type: "DISPOSED" });
      }
    } catch (error) {
      respond({
        id: message.id,
        type: "ERROR",
        message: error instanceof Error ? error.message : "Unknown inference error."
      });
    }
  })();
});
