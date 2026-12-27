# Human decision model — Phase 6

This module contains policy post-processing and clock allocation only. Move ranking is derived from neural logits over rules-core-approved legal actions. The default selector chooses the model's highest-probability legal action; it does not inject scripted blunders or use classical position evaluation.

Clock allocation uses normalized policy entropy, legal-choice count, value uncertainty, increment, and a learned phase-time multiplier. It is bounded by the remaining clock and a reserve policy. Profile values are defaults until fitted from real training/game timing data; they are not claimed to be learned yet.
