# Model artifacts

Trained model weights are not committed to this repository. Model manifests and checksums will be versioned here; large ONNX artifacts should be published as release assets when available.

The current repository defines the neural input/output contract only. No trained model is available yet, so the extension must report the engine as unavailable rather than presenting random or untrained predictions as chess strength.


`manifest.json` records the current tensor contract and explicitly marks the model as `not-trained`. It must not be changed to `ready` until a compatible ONNX file is produced, its SHA-256 checksum is verified, and held-out evaluation has been performed.
