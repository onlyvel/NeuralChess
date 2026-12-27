# Roadmap

- [x] Phase 0: initialize repository and engineering conventions
- [x] Phase 1: Chrome/Firefox Manifest V3 extension shell, popup, options, background messaging, local preference storage, and CI build
- [x] Phase 2: deterministic chess rules/core, legal move generation, special moves, notation, terminal-state detection, and automated tests
- [x] Phase 3: neural model contract, 18-plane input encoding, canonical side-to-move orientation, policy action mapping, and legal-action mask
- [x] Phase 4: ONNX Runtime Web worker, WebGPU-first/WASM fallback, and packaged WASM assets
- [x] Phase 5: standalone legal-move board, Bullet/Blitz/Rapid/Custom clocks, and game reset controls
- [x] Phase 6: legal neural policy ranking, uncertainty-aware clock budgeting, and cancellable turn orchestration
- [x] Phase 7a: compact residual-attention model, Lichess CC0 reservoir-sampled PGN acquisition, filtering, sanitization, supervised policy/value training, and ONNX export code
- [x] Phase 7b: neural-vs-neural self-play, terminal-outcome policy-gradient updates, legal-action-only sampling/loss, checkpoint continuation, and capped-game rejection
- [x] Phase 7c: held-out PGN metrics and color-balanced neural-vs-random legal match sanity evaluation
- [ ] Phase 7d: execute real dataset collection, supervised training, self-play, held-out evaluation, and produce a validated trained checkpoint
- [x] Phase 8a: model manifest schema, manifest validation tests, opt-in IndexedDB experience storage, and held-out evaluation script
- [ ] Phase 8b: trained model checksum/package, calibration, and low-memory device benchmarks
- [ ] Phase 9: permitted website integrations and release packaging

## Phase 7 completion criteria

- [x] Reproducible Lichess CC0 acquisition with compressed-byte cap and reservoir sampling.
- [x] Separate train/evaluation PGNs and metadata.
- [x] Supervised policy/value training with legal-action masking.
- [x] Self-play reinforcement learning with legal-action-only sampling and policy updates.
- [x] Held-out metrics and a match smoke test against a random legal policy.
- [ ] Actual dataset acquisition and training runs completed and their logs retained.
- [ ] Model passes evaluation and ONNX export/runtime contract checks.

Phase 7a–7c code is implemented. Phase 7d remains open until compute has actually produced and validated model weights. CI success is not evidence of model strength or training completion.

## Phase 3 exit criteria

- Position tensor shape and channel semantics are documented and tested.
- Black-to-move positions use a consistent canonical orientation.
- Policy indices distinguish all promotion choices.
- Legal-action masks come only from the deterministic rules core.
- No untrained model is represented as a functioning chess engine.
