# Human-like behavior architecture

## Product contract

NeuralChess has two separate decision modes:

- **Analysis mode** ranks legal moves deterministically and reports the model's highest-probability candidate.
- **Play mode** may sample from a personality-conditioned nucleus of legal policy moves. This allows different play styles without changing the rules core or corrupting the analysis recommendation.
- **Autopilot** is optional and only executes the selected play-mode move for its configured side.

The model never gets to bypass the deterministic legal-move generator.

## Personality profiles

The first implementation provides four selectable profiles:

- Balanced: conservative temperature and a moderate candidate nucleus.
- Aggressive: broader sampling and more willingness to explore sharp alternatives.
- Positional: lower temperature and a narrower candidate nucleus.
- Creative: higher temperature and a broader candidate nucleus.
- Tactical: a narrower, more deliberate candidate nucleus intended to favor forcing continuations represented by the learned policy. Its slogan is “+1 progress toward checkmate”; this is a style description, not a guarantee that every move advances a forced mate.

These values are **initial design priors**, not learned personality measurements or calibrated Elo levels. They are kept in one profile registry so future training can replace the priors with corpus-fitted values.

## Learned mistakes

The supervised policy is trained on moves actually played in human PGN games. It therefore learns the distribution of human decisions, including imperfect choices present in its training corpus, rather than receiving only idealized best-move labels. Personality temperature and top-p sampling expose different parts of that learned distribution.

This is not yet a dedicated blunder classifier. The current model does not reliably label an individual move as an inaccuracy, mistake, or blunder. That requires a larger, quality-annotated dataset and a separately validated neural error-prediction head. Do not present a low-probability move as a proven blunder solely because its policy probability is low.

## Next learning stages

1. Expand the PGN corpus and retain player/time-control metadata where licensing and privacy allow.
2. Fit personality parameters from player-level move distributions instead of hand-authored priors.
3. Add a neural move-quality target using held-out human decisions and independently verified position outcomes; do not use Stockfish or classical evaluation as a hidden teacher.
4. Calibrate the quality head against human-labeled or otherwise defensible examples before displaying mistake categories.
5. Evaluate personality consistency, move diversity, and mistake frequency on held-out games.

## Safety and fair-play boundary

The analysis UI is intended for the standalone board and permitted study contexts. Do not add hidden move suggestions to live competitive human-vs-human games.
