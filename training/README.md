# NeuralChess training pipeline — Phase 7a–7c

NeuralChess uses a compact residual-attention policy/value network. Human PGN moves supervise the policy head; game outcomes supervise the value head. The self-play stage improves the policy from complete game outcomes. Chess legality comes only from python-chess / the deterministic rules core. There is no Stockfish, alpha-beta search, or handcrafted positional evaluation.

## 1. Collect Lichess data (Phase 7a)

Lichess's official Open Database publishes standard rated games under CC0.

```bash
python -m pip install -r training/requirements.txt
python training/download_lichess.py --max-games 20000 --max-download-mb 512
```

Options:
- `--month YYYY-MM`: archive month; defaults to the latest complete month.
- `--max-games 20000`: maximum reservoir sample size.
- `--max-download-mb 512`: hard cap on compressed bytes consumed.
- `--min-elo 1200`: minimum rating required for both players.
- `--time-controls bullet,blitz,rapid`: accepted clock categories.
- `--seed 42`: reproducible reservoir sample and split.
- `--output-dir datasets/lichess`: output folder.

The downloader scans only up to the compressed-byte cap and uses reservoir sampling across all eligible games it parses, rather than taking only the first games in the archive. It filters non-standard variants, bot titles, unfinished games, missing/low ratings, and unsupported time controls. Player usernames and comments are removed.

Outputs:
- `datasets/lichess/lichess-train.pgn`
- `datasets/lichess/lichess-eval.pgn`
- `datasets/lichess/dataset-metadata.json`

The metadata records the source, CC0 license, archive month, byte limit, sampling seed, and counts. Keep it with the dataset.

## 2. Supervised policy/value training (Phase 7a)

```bash
python training/train.py --pgn datasets/lichess/lichess-train.pgn --output artifacts/neuralchess-supervised.pt --epochs 3 --batch-size 8
python training/evaluate.py --pgn datasets/lichess/lichess-eval.pgn --checkpoint artifacts/neuralchess-supervised.pt
```

The training script masks illegal actions before policy cross-entropy. It saves model weights and training metadata after every epoch.

## 3. Self-play reinforcement learning (Phase 7b)

Start from the supervised checkpoint:

```bash
python training/self_play.py --checkpoint artifacts/neuralchess-supervised.pt --output artifacts/neuralchess-selfplay.pt --games 64 --iterations 10 --max-plies 300 --batch-size 64
```

Each side uses the same neural policy and samples only from legal moves. Completed game outcomes train the policy-gradient and value objectives. Games that hit the safety ply cap without a real terminal result are discarded. The self-play loss normalizes exclusively over legal actions. Continue training from the resulting checkpoint by passing it as the next `--checkpoint`.

## 4. Strength sanity evaluation (Phase 7c)

```bash
python training/evaluate_matches.py --checkpoint artifacts/neuralchess-selfplay.pt --games 100
python training/evaluate.py --pgn datasets/lichess/lichess-eval.pgn --checkpoint artifacts/neuralchess-selfplay.pt
```

The match evaluator alternates colors and plays the neural model against a uniformly random legal-move opponent. It reports wins, draws, losses, and score. This is a smoke-test baseline, **not an Elo rating** and not proof of competitive strength. Held-out top-1 policy accuracy and value MAE are reported separately.

## 5. Export

```bash
python training/export_onnx.py --checkpoint artifacts/neuralchess-selfplay.pt --output models/neuralchess.onnx
```

The exported tensor contract is input `[B,18,8,8]`, policy `[B,20480]`, value `[B,1]`. ONNX export and browser inference must be validated before setting the model manifest to ready.

## Compute guidance

Use a cloud notebook or computer with PyTorch installed. Do not run training on a low-memory phone. CUDA is selected automatically when available; CPU training can be slow. Begin with a small sample and a few epochs, inspect metrics, then scale gradually.

## Completion boundary

The repository now contains the data acquisition, supervised training, self-play, and match-evaluation code. These scripts do **not** mean a trained checkpoint exists. Phase 7 model production is complete only after a real dataset run, supervised training, self-play, held-out evaluation, and ONNX export all succeed. No model is considered ready merely because CI passes.
