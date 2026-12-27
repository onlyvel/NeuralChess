export interface NeuralModelManifest {
  modelVersion: string;
  status: "not-trained" | "ready";
  modelUrl: string | null;
  sha256: string | null;
  input: { name: string; shape: [number, number, number, number] };
  outputs: {
    policy: { name: string; shape: [number, number] };
    value: { name: string; shape: [number, number] };
  };
}

export function validateModelManifest(value: unknown): NeuralModelManifest {
  if (!value || typeof value !== "object") throw new TypeError("Model manifest must be an object.");
  const manifest = value as Partial<NeuralModelManifest>;
  if (!manifest.modelVersion || !["not-trained", "ready"].includes(manifest.status ?? "")) {
    throw new TypeError("Model manifest version or status is invalid.");
  }
  if (manifest.status === "ready" && (!manifest.modelUrl || !manifest.sha256)) {
    throw new TypeError("A ready model must include a model URL and SHA-256 checksum.");
  }
  if (
    manifest.input?.shape?.join(",") !== "1,18,8,8" ||
    manifest.outputs?.policy?.shape?.[1] !== 20480 ||
    manifest.outputs?.value?.shape?.[1] !== 1
  ) {
    throw new TypeError("Model tensor schema does not match NeuralChess.");
  }
  return manifest as NeuralModelManifest;
}
