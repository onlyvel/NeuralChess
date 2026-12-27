"""Supervised policy/value training from PGN games."""
from __future__ import annotations

import argparse
import os
from pathlib import Path

import torch
from torch import nn
from torch.utils.data import DataLoader

from dataset import PgnPositionDataset
from model import NeuralChessNet


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pgn", required=True, help="Path to a PGN file")
    parser.add_argument("--output", default="artifacts/neuralchess.pt")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--max-games", type=int, default=0)
    parser.add_argument("--learning-rate", type=float, default=0.0003)
    args = parser.parse_args()

    torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = NeuralChessNet().to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)
    value_loss_fn = nn.SmoothL1Loss()
    dataset = PgnPositionDataset(args.pgn, max_games=args.max_games)
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    for epoch in range(1, args.epochs + 1):
        model.train()
        loader = DataLoader(dataset, batch_size=args.batch_size, num_workers=0)
        total_loss = 0.0
        batches = 0

        for positions, targets, outcomes, legal_masks in loader:
            positions = positions.to(device)
            targets = targets.to(device)
            outcomes = outcomes.to(device)
            legal_masks = legal_masks.to(device)

            optimizer.zero_grad(set_to_none=True)
            policy_logits, values = model(positions)
            policy_logits = policy_logits.masked_fill(~legal_masks, -1e9)
            policy_loss = nn.functional.cross_entropy(policy_logits, targets)
            value_loss = value_loss_fn(values, outcomes)
            loss = policy_loss + 0.5 * value_loss
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()

            total_loss += float(loss.detach().cpu())
            batches += 1

        if batches == 0:
            raise RuntimeError("No completed PGN positions found. Check the PGN file.")
        checkpoint = {
            "model_state_dict": model.state_dict(),
            "optimizer_state_dict": optimizer.state_dict(),
            "model_config": {"channels": 48, "residual_blocks": 4},
            "training_stage": "supervised-human-pgn",
            "epoch": epoch,
            "average_loss": total_loss / batches,
        }
        torch.save(checkpoint, output_path)
        print(f"epoch={epoch} batches={batches} loss={total_loss / batches:.5f} saved={output_path}")


if __name__ == "__main__":
    main()
