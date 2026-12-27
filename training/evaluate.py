"""Evaluate a checkpoint on a separate completed-games PGN file."""
from __future__ import annotations

import argparse
import os

import torch
from torch.utils.data import DataLoader

from dataset import PgnPositionDataset
from model import NeuralChessNet


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pgn", required=True, help="Held-out PGN file, not used for training")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--batch-size", type=int, default=8)
    args = parser.parse_args()

    torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    config = checkpoint.get("model_config", {})
    model = NeuralChessNet(
        channels=int(config.get("channels", 48)),
        residual_blocks=int(config.get("residual_blocks", 4)),
    )
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    correct = 0
    count = 0
    value_error = 0.0
    with torch.no_grad():
        loader = DataLoader(PgnPositionDataset(args.pgn), batch_size=args.batch_size, num_workers=0)
        for positions, targets, outcomes, legal_masks in loader:
            policy, value = model(positions)
            policy = policy.masked_fill(~legal_masks, -1e9)
            correct += int((policy.argmax(dim=1) == targets).sum())
            value_error += float(torch.abs(value - outcomes).sum())
            count += int(targets.shape[0])

    if count == 0:
        raise RuntimeError("No completed PGN positions found.")
    print(f"positions={count}")
    print(f"legal_top1_accuracy={correct / count:.4f}")
    print(f"value_mae={value_error / count:.4f}")


if __name__ == "__main__":
    main()
