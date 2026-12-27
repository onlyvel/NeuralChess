"""Export a trained NeuralChess checkpoint to the browser ONNX contract."""
from __future__ import annotations

import argparse
from pathlib import Path

import torch

from model import NeuralChessNet


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--output", default="../models/neuralchess.onnx")
    args = parser.parse_args()

    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    config = checkpoint.get("model_config", {})
    model = NeuralChessNet(
        channels=int(config.get("channels", 48)),
        residual_blocks=int(config.get("residual_blocks", 4)),
    )
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    dummy = torch.zeros(1, 18, 8, 8, dtype=torch.float32)
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        dummy,
        str(output_path),
        input_names=["input"],
        output_names=["policy_logits", "value"],
        dynamic_axes={
            "input": {0: "batch"},
            "policy_logits": {0: "batch"},
            "value": {0: "batch"},
        },
        opset_version=17,
        do_constant_folding=True,
        dynamo=False,
    )
    print(f"Exported ONNX model: {output_path}")


if __name__ == "__main__":
    main()
