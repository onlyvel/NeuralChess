# Training pipeline — Phase 7

The training pipeline implements a compact residual convolutional network, two self-attention blocks, and policy/value heads. Supervised training reads completed PGN games as a streaming dataset, labels the played move and final game outcome, and masks illegal policy actions before calculating cross-entropy.

## Run in a cloud notebook

This project targets browser extension users on low-memory devices. Do not train the network on the phone. Use a free notebook runtime when available, or a computer with PyTorch installed.

```bash
python -m pip install -r training/requirements.txt
python training/train.py --pgn /path/to/games.pgn --output artifacts/neuralchess.pt --epochs 3 --batch-size 8
python training/evaluate.py --pgn /path/to/held-out-games.pgn --checkpoint artifacts/neuralchess.pt
python training/export_onnx.py --checkpoint artifacts/neuralchess.pt --output models/neuralchess.onnx
```

The PGN file must contain completed games with valid results. Start with a small dataset and batch size 4–8. CUDA is used automatically when available; CPU training is supported but can be slow.

## Important limitations

- No PGN dataset or trained weights are included.
- Training is supervised from human games; self-play reinforcement learning is a later task.
- A low training loss does not prove playing strength. Evaluate on held-out games and legal-move tests before distributing a model.
- Exported ONNX tensors must match the browser contract: input [1,18,8,8], policy [1,20480], value [1,1].
- Model output is never trusted to choose an illegal move; the browser legal mask remains authoritative.
