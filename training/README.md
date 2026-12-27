# NeuralChess training pipeline — Phase 7a–7e

NeuralChess uses a compact residual-attention policy/value network. Human PGN moves supervise the policy head; game outcomes supervise the value head. The self-play stage improves the policy from complete game outcomes. Chess legality comes only from python-chess / the deterministic rules core. There is no Stockfish, alpha-beta search, or handcrafted positional evaluation.

## Current checkpoint status

A first prototype training run has been completed:
- 500 sampled Lichess CC0 games from a bounded archive sample.
- 444 training games and 56 held-out evaluation games.
- Supervised policy/value checkpoint followed by one short self-play iteration over 20 games.
- ONNX export: `models/neuralchess_phase3b.onnx`.
- ONNX checker and CPU inference passed.
- A 20-game smoke match against a uniformly random legal-move opponent scored 0.65; 10 games reached the configured ply cap.

This is only a pipeline-validation checkpoint. It is not an Elo rating and does not establish competitive playing strength. The next model task is to increase the dataset and self-play volume, then compare checkpoints on a larger held-out set.

## Recommended: run from a phone with Kaggle Notebooks

[Open the NeuralChess Kaggle training notebook](https://www.kaggle.com/kernels/welcome?src=https://github.com/onlyvel/NeuralChess/blob/main/training/NeuralChess_Kaggle_Training.ipynb).

If the import link does not open directly, open Kaggle Notebooks, create a notebook, then choose **File → Import Notebook → Load from URL** and paste:
`https://github.com/onlyvel/NeuralChess/blob/main/training/NeuralChess_Kaggle_Training.ipynb`

In Kaggle notebook Settings:
- Accelerator: GPU if available; availability and quota can vary.
- Internet: On.
- Run cells one by one from top to bottom for the first interactive run.
- Keep the notebook session open while training. Sessions have execution limits.
- Save a Notebook Version so output files can be reused or downloaded.

## Alternative: Google Colab

[Open the NeuralChess Colab training notebook](https://colab.research.google.com/github/onlyvel/NeuralChess/blob/main/training/NeuralChess_Phase7_Training.ipynb).

Colab free GPU access and session duration are not guaranteed. Kaggle is an alternative when Colab repeatedly disconnects.

## 1. Collect Lichess data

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

The downloader scans only up to the compressed-byte cap and uses reservoir sampling across eligible games. It filters non-standard variants, bot titles, unfinished games, missing/low ratings, and unsupported time controls. Player usernames and comments are removed.

## 2. Supervised policy/value training

```bash
python training/train.py --pgn datasets/lichess/lichess-train.pgn --output artifacts/neuralchess-supervised.pt --epochs 3 --batch-size 8
python training/evaluate.py --pgn datasets/lichess/lichess-eval.pgn --checkpoint artifacts/neuralchess-supervised.pt
```

## 3. Self-play reinforcement learning

```bash
python training/self_play.py --checkpoint artifacts/neuralchess-supervised.pt --output artifacts/neuralchess-selfplay.pt --games 64 --iterations 10 --max-plies 500 --batch-size 64
```

Each side uses the same neural policy and samples only from legal moves. Completed game outcomes train the policy-gradient and value objectives. Games that hit the safety ply cap without a real terminal result are discarded. The self-play loss normalizes exclusively over legal actions.

## 4. Strength sanity evaluation

```bash
python training/evaluate_matches.py --checkpoint artifacts/neuralchess-selfplay.pt --games 100
python training/evaluate.py --pgn datasets/lichess/lichess-eval.pgn --checkpoint artifacts/neuralchess-selfplay.pt
```

The match evaluator alternates colors against a uniformly random legal-move opponent. This is a smoke-test baseline, **not an Elo rating** and not proof of competitive strength. Held-out top-1 policy accuracy and value MAE are reported separately.

## 5. Export

```bash
python training/export_onnx.py --checkpoint artifacts/neuralchess-selfplay.pt --output models/neuralchess.onnx
```

The exported tensor contract is input `[B,18,8,8]`, policy `[B,20480]`, value `[B,1]`. ONNX export and browser inference must be validated before a new candidate replaces the current packaged model.

## Completion boundary

The first end-to-end prototype pipeline has run and produced a validated ONNX model. The training pipeline is not considered complete until larger data/self-play runs, held-out comparisons, calibration, and device benchmarks have been completed. CI success is not evidence of model strength.
