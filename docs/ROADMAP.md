# Roadmap

- [x] Phase 0: initialize repository and engineering conventions
- [x] Phase 1: Firefox Manifest V3 extension shell, popup, options, background messaging, local preference storage, and CI build
- [x] Phase 2: deterministic chess rules/core, legal move generation, special moves, notation, terminal-state detection, and automated tests
- [x] Phase 3: neural model contract, 18-plane input encoding, canonical side-to-move orientation, policy action mapping, and legal-action mask
- [x] Phase 4: ONNX Runtime Web worker, WebGPU-first/WASM fallback, and packaged WASM assets
- [x] Phase 5: standalone legal-move board, Bullet/Blitz/Rapid/Custom clocks, and game reset controls
- [x] Phase 6: legal neural policy ranking, uncertainty-aware clock budgeting, and cancellable turn orchestration
- [x] Phase 7a: compact residual-attention model, Lichess CC0 reservoir-sampled PGN acquisition, filtering, sanitization, supervised policy/value training, and ONNX export code
- [x] Phase 7b: neural-vs-neural self-play, terminal-outcome policy-gradient updates, legal-action-only sampling/loss, checkpoint continuation, and capped-game rejection
- [x] Phase 7c: held-out PGN metrics and color-balanced neural-vs-random legal match sanity evaluation
- [x] Phase 7d prototype: real dataset acquisition, supervised training, short self-play run, held-out split, ONNX export, checksum, and CPU inference validation
- [ ] Phase 7e: scale training data and self-play, compare checkpoints on a meaningful held-out set, and establish reproducible strength metrics
- [x] Phase 8a: model manifest schema, manifest validation tests, opt-in IndexedDB experience storage, and held-out evaluation script
- [x] Phase 8b packaging: trained prototype checksum, Firefox package integrity checks, and automated rolling GitHub Release workflow
- [x] Phase 8c UI foundation: live board threat overview for checked king, attacked friendly pieces, and attacked enemy pieces (attack-map based; not a tactical search)\n- [ ] Phase 8c: probability/value calibration, inference latency profiling, and low-memory device benchmarks
- [x] Phase 8d foundation: selectable human personality priors, legal top-p policy sampling, and separation of deterministic analysis ranking from optional play-mode sampling
- [ ] Phase 8e: fit personality profiles from larger human PGN corpora and train/calibrate a dedicated neural move-quality model for inaccuracy, mistake, and blunder prediction
- [ ] Phase 9: complete Chess.com analysis/review integration, Firefox Android compatibility testing, Mozilla signing, and public add-on release

## Model validation boundary

The current checkpoint is a prototype trained from 500 sampled Lichess games and one short self-play run. It exported successfully to ONNX, passed ONNX validation, and completed CPU inference. A 20-game smoke match against a uniformly random legal-move opponent scored 0.65, with 10 games reaching the ply cap. This is not an Elo rating and is not proof of competitive strength.

Do not describe the prototype as a strong or competitive chess engine. Phase 7e remains open until larger training runs and stronger held-out evaluations are completed. CI success validates software packaging, not playing strength.

## Core constraints

- No Stockfish, Stockfish NNUE, classical alpha-beta search, or handcrafted positional/material evaluation.
- Deterministic chess rules are allowed for legal move generation and terminal-state detection.
- Neural policy/value inference is responsible for move preference.
- Browser integrations must not provide hidden assistance during competitive human-vs-human games.


## Human-like behavior

See [Human behavior architecture](HUMAN_BEHAVIOR.md). The first personality profiles are explicit priors, while the supervised policy already learns from moves played in human PGNs. A dedicated, calibrated blunder classifier is still future work; policy probability alone is not a reliable blunder label.


## Chess.com integration status

The current integration is scoped to Chess.com analysis/review routes (`/analysis*`) and is not injected into live competitive play pages. It provides a visible NeuralChess launcher, explicit on-demand neural analysis, a best-move arrow, policy probability, value output, and a basic attack-map summary.

The board parser has unit tests for piece-class parsing and FEN snapshot reconstruction. If the site does not expose full FEN, the snapshot fallback cannot recover castling rights, en-passant state, or move counters; analysis must disclose this limitation. Turn detection must be confirmed from a full FEN or the active clock indicator rather than guessed.

Remaining release gates include real Firefox Android testing on current Chess.com markup, verification of full-FEN/turn extraction on analysis pages, model-load and inference profiling on low-memory devices, Mozilla signing, and a signed XPI installation test.
