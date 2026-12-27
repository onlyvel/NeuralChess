# Browser inference runtime — Phase 4

The runtime executes a versioned ONNX model in a dedicated module worker. It tries WebGPU first and falls back to WASM. WASM assets are bundled with each extension package and configured for one thread to keep memory and CPU use predictable on lower-end devices.

## Contract

- Worker input: float32 tensor [1, 18, 8, 8].
- Required outputs: float32 policy logits (20,480 values) and float32 value.
- The caller must apply the rules-core legal mask before selecting a move.
- The worker never generates legal moves, evaluates chess positions, or performs classical search.
- Model inference runs outside the popup UI thread.

## Loading

Use `NeuralInferenceClient.load(workerUrl, modelUrl, modelVersion)`. The worker reports whether WebGPU or WASM was selected. Pass extension-local URLs for the worker and model.

The runtime does not include trained weights. A model URL must point to a compatible ONNX model supplied by a later training/export phase. The extension must stay in its unavailable state until a valid model is installed and loaded.
