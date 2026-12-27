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
  if (
    typeof manifest.modelVersion !== "string" ||
    !manifest.modelVersion.trim() ||
    !["not-trained", "ready"].includes(manifest.status ?? "")
  ) {
    throw new TypeError("Model manifest version or status is invalid.");
  }
  if (manifest.status === "ready") {
    if (typeof manifest.modelUrl !== "string" || !manifest.modelUrl.trim()) {
      throw new TypeError("A ready model must include a model URL.");
    }
    if (manifest.modelUrl.startsWith("/") || manifest.modelUrl.includes("..") || manifest.modelUrl.includes("://")) {
      throw new TypeError("Model URL must be a safe extension-relative path.");
    }
    if (typeof manifest.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(manifest.sha256)) {
      throw new TypeError("A ready model must include a valid SHA-256 checksum.");
    }
  }
  if (
    manifest.input?.name !== "input" ||
    manifest.input?.shape?.join(",") !== "1,18,8,8" ||
    manifest.outputs?.policy?.name !== "policy_logits" ||
    manifest.outputs?.policy?.shape?.join(",") !== "1,20480" ||
    manifest.outputs?.value?.name !== "value" ||
    manifest.outputs?.value?.shape?.join(",") !== "1,1"
  ) {
    throw new TypeError("Model tensor schema does not match NeuralChess.");
  }
  return manifest as NeuralModelManifest;
}
