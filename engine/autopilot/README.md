# Autopilot — Phase 6

The turn orchestrator requests one neural policy decision, derives a bounded thinking budget from policy entropy/value uncertainty and the active clock, waits for that budget, then verifies the position has not changed and the move remains legal before applying it.

It does not run alpha-beta, Stockfish, or handcrafted chess evaluation. Cancellation is supported through AbortSignal. A trained ONNX model is still required before this path can be used for actual AI play.
