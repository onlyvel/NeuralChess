"""Self-play policy-gradient training for NeuralChess.

Both colors use the same neural policy. Only legal moves are sampled. Completed
games provide terminal outcome targets; no handcrafted evaluation or classical
search is used.
"""
from __future__ import annotations

import argparse
import os
import random
from pathlib import Path

import chess
import numpy as np
import torch
from dataset import action_index, encode_position
from model import NeuralChessNet


def load_model(checkpoint_path: str, device: torch.device) -> tuple[NeuralChessNet, dict]:
    checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=False)
    config = checkpoint.get("model_config", {})
    model = NeuralChessNet(
        channels=int(config.get("channels", 48)),
        residual_blocks=int(config.get("residual_blocks", 4)),
    ).to(device)
    model.load_state_dict(checkpoint["model_state_dict"])
    return model, checkpoint


def collect_game(model: NeuralChessNet, device: torch.device, temperature: float,
                 max_plies: int) -> tuple[list[tuple[np.ndarray, int, list[int]]], float] | None:
    board = chess.Board()
    trajectory: list[tuple[np.ndarray, int, list[int]]] = []
    model.eval()

    while not board.is_game_over(claim_draw=True) and board.ply() < max_plies:
        legal_moves = list(board.legal_moves)
        if not legal_moves:
            break
        features = encode_position(board)
        indices = [action_index(move, board.turn) for move in legal_moves]
        with torch.no_grad():
            logits, _ = model(torch.from_numpy(features).unsqueeze(0).to(device))
            legal_logits = logits[0, indices] / max(temperature, 0.05)
            probabilities = torch.softmax(legal_logits, dim=0)
            selected = int(torch.multinomial(probabilities, 1).item())
        trajectory.append((features, indices[selected], indices))
        board.push(legal_moves[selected])

    # A hard ply cap is not a real result. Exclude capped games from learning.
    if not board.is_game_over(claim_draw=True):
        return None
    result = board.result(claim_draw=True)
    white_outcome = 1.0 if result == "1-0" else -1.0 if result == "0-1" else 0.0
    return trajectory, white_outcome


def update_from_games(model: NeuralChessNet, optimizer: torch.optim.Optimizer,
                      games: list[tuple[list[tuple[np.ndarray, int, list[int]]], float]],
                      device: torch.device, batch_size: int,
                      value_weight: float, entropy_weight: float) -> dict[str, float]:
    samples: list[tuple[np.ndarray, int, list[int], float]] = []
    for trajectory, white_outcome in games:
        for ply_index, (features, action, legal_indices) in enumerate(trajectory):
            side_outcome = white_outcome if ply_index % 2 == 0 else -white_outcome
            samples.append((features, action, legal_indices, side_outcome))
    if not samples:
        raise RuntimeError("Self-play produced no completed game positions.")

    order = np.random.permutation(len(samples))
    model.train()
    totals = {"loss": 0.0, "policy_loss": 0.0, "value_loss": 0.0, "batches": 0.0}
    for start in range(0, len(order), batch_size):
        batch = [samples[int(index)] for index in order[start:start + batch_size]]
        positions = torch.from_numpy(np.stack([item[0] for item in batch])).to(device)
        targets = torch.tensor([[item[3]] for item in batch], dtype=torch.float32, device=device)
        optimizer.zero_grad(set_to_none=True)
        logits, values = model(positions)
        policy_terms = []
        entropy_terms = []
        for row, (_, action, legal_indices, _) in enumerate(batch):
            # Normalize only over rules-core legal actions.
            legal_logits = logits[row, legal_indices]
            legal_log_probs = torch.log_softmax(legal_logits, dim=0)
            policy_terms.append(legal_log_probs[legal_indices.index(action)])
            legal_probabilities = torch.softmax(legal_logits, dim=0)
            entropy_terms.append(-(legal_probabilities * legal_log_probs).sum())
        chosen_log_probs = torch.stack(policy_terms)
        entropy = torch.stack(entropy_terms).mean()
        advantages = (targets.squeeze(1) - values.squeeze(1)).detach()
        policy_loss = -(chosen_log_probs * advantages).mean()
        value_loss = torch.nn.functional.smooth_l1_loss(values, targets)
        loss = policy_loss + value_weight * value_loss - entropy_weight * entropy
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        totals["loss"] += float(loss.detach().cpu())
        totals["policy_loss"] += float(policy_loss.detach().cpu())
        totals["value_loss"] += float(value_loss.detach().cpu())
        totals["batches"] += 1.0

    for key in ("loss", "policy_loss", "value_loss"):
        totals[key] /= max(totals["batches"], 1.0)
    return totals


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True, help="Supervised or previous self-play checkpoint")
    parser.add_argument("--output", default="artifacts/neuralchess-selfplay.pt")
    parser.add_argument("--games", type=int, default=64)
    parser.add_argument("--iterations", type=int, default=10)
    parser.add_argument("--max-plies", type=int, default=300)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--temperature", type=float, default=1.0)
    parser.add_argument("--learning-rate", type=float, default=0.00005)
    parser.add_argument("--value-weight", type=float, default=0.5)
    parser.add_argument("--entropy-weight", type=float, default=0.01)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", choices=("auto", "cpu", "cuda"), default="auto")
    args = parser.parse_args()
    if min(args.games, args.iterations, args.max_plies, args.batch_size) < 1:
        parser.error("games, iterations, max-plies and batch-size must be positive")
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA was requested but is not available")

    device = torch.device("cuda" if args.device == "cuda" or (args.device == "auto" and torch.cuda.is_available()) else "cpu")
    torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
    torch.manual_seed(args.seed)
    np.random.seed(args.seed)
    random.seed(args.seed)

    model, source_checkpoint = load_model(args.checkpoint, device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)
    if "optimizer_state_dict" in source_checkpoint:
        try:
            optimizer.load_state_dict(source_checkpoint["optimizer_state_dict"])
        except (ValueError, KeyError):
            pass

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    for iteration in range(1, args.iterations + 1):
        games = []
        attempts = 0
        while len(games) < args.games and attempts < args.games * 8:
            attempts += 1
            game = collect_game(model, device, args.temperature, args.max_plies)
            if game is not None and game[0]:
                games.append(game)
        if not games:
            raise RuntimeError("No completed self-play games. Increase --max-plies or inspect the model.")

        metrics = update_from_games(model, optimizer, games, device, args.batch_size,
                                    args.value_weight, args.entropy_weight)
        total_plies = sum(len(trajectory) for trajectory, _ in games)
        checkpoint = {
            "model_state_dict": model.state_dict(),
            "optimizer_state_dict": optimizer.state_dict(),
            "model_config": source_checkpoint.get("model_config", {"channels": 48, "residual_blocks": 4}),
            "training_stage": "self-play-policy-gradient",
            "iteration": iteration,
            "games": len(games),
            "positions": total_plies,
            "decisive_games": sum(1 for _, outcome in games if outcome != 0),
            "metrics": metrics,
            "seed": args.seed,
        }
        torch.save(checkpoint, output)
        print(f"iteration={iteration} games={len(games)} positions={total_plies} "
              f"loss={metrics['loss']:.5f} policy={metrics['policy_loss']:.5f} "
              f"value={metrics['value_loss']:.5f} saved={output}")


if __name__ == "__main__":
    main()
