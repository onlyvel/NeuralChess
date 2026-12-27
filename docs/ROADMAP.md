# Roadmap

- [x] Phase 0: initialize repository and engineering conventions
- [x] Phase 1: Chrome/Firefox Manifest V3 extension shell, popup, options, background messaging, local preference storage, and CI build
- [x] Phase 2: deterministic chess rules/core, legal move generation, special moves, notation, terminal-state detection, and automated tests
- [x] Phase 3: neural model contract, 18-plane input encoding, canonical side-to-move orientation, policy action mapping, and legal-action mask
- [x] Phase 4: ONNX Runtime Web worker, WebGPU-first/WASM fallback, and packaged WASM assets
- [x] Phase 5: standalone legal-move board, Bullet/Blitz/Rapid/Custom clocks, and game reset controls
- [x] Phase 6: legal neural policy ranking, uncertainty-aware clock budgeting, and cancellable turn orchestration
- [x] Phase 7a: compact PyTorch residual-attention model, streaming PGN dataset, supervised policy/value training, and ONNX export
- [x] Phase 7a.1: bounded Lichess CC0 dataset downloader, standard-game filters, sanitized PGN output, and deterministic train/eval split
- [ ] Phase 7b: self-play reinforcement learning and strength evaluation
- [x] Phase 8a: model manifest schema, manifest validation tests, opt-in IndexedDB experience storage, and held-out evaluation script
- [ ] Phase 8b: trained model checksum/package, calibration, and low-memory device benchmarks
- [ ] Phase 9: permitted website integrations and release packaging

## Phase 3 exit criteria

- Position tensor shape and channel semantics are documented and tested.
- Black-to-move positions use a consistent canonical orientation.
- Policy indices distinguish all promotion choices.
- Legal-action masks come only from the deterministic rules core.
- No untrained model is represented as a functioning chess engine.
