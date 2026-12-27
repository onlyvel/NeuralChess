"""Sanity-match evaluation: neural policy against a uniformly random legal player."""
from __future__ import annotations
import argparse
import random
import os
import torch
import chess
from dataset import encode_position, action_index
from model import NeuralChessNet


def load_model(path: str, device: torch.device) -> NeuralChessNet:
    checkpoint = torch.load(path, map_location="cpu", weights_only=False)
    config = checkpoint.get("model_config", {})
    model = NeuralChessNet(
        channels=int(config.get("channels", 48)),
        residual_blocks=int(config.get("residual_blocks", 4)),
    ).to(device)
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()
    return model


def neural_move(model: NeuralChessNet, board: chess.Board, device: torch.device) -> chess.Move:
    legal = list(board.legal_moves)
    encoded = encode_position(board)
    indices = [action_index(move, board.turn) for move in legal]
    with torch.no_grad():
        logits, _ = model(torch.from_numpy(encoded).unsqueeze(0).to(device))
        selected = int(torch.argmax(logits[0, indices]).item())
    return legal[selected]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--games", type=int, default=100)
    parser.add_argument("--max-plies", type=int, default=300)
    parser.add_argument("--seed", type=int, default=123)
    parser.add_argument("--device", choices=("auto", "cpu", "cuda"), default="auto")
    args = parser.parse_args()
    if args.games < 1 or args.max_plies < 1:
        parser.error("games and max-plies must be positive")
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA requested but unavailable")
    device = torch.device("cuda" if args.device == "cuda" or (args.device == "auto" and torch.cuda.is_available()) else "cpu")
    torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
    model = load_model(args.checkpoint, device)
    rng = random.Random(args.seed)
    results = {"wins": 0, "draws": 0, "losses": 0, "capped": 0}
    for game_index in range(args.games):
        neural_color = chess.WHITE if game_index % 2 == 0 else chess.BLACK
        board = chess.Board()
        while not board.is_game_over(claim_draw=True) and board.ply() < args.max_plies:
            if board.turn == neural_color:
                move = neural_move(model, board, device)
            else:
                move = rng.choice(list(board.legal_moves))
            if move not in board.legal_moves:
                raise RuntimeError("Move generator produced an illegal move.")
            board.push(move)
        if not board.is_game_over(claim_draw=True):
            results["capped"] += 1
            results["draws"] += 1
            continue
        outcome = board.result(claim_draw=True)
        if outcome == "1/2-1/2":
            results["draws"] += 1
        elif (outcome == "1-0") == (neural_color == chess.WHITE):
            results["wins"] += 1
        else:
            results["losses"] += 1
    score = (results["wins"] + 0.5 * results["draws"]) / args.games
    print(f"games={args.games} wins={results['wins']} draws={results['draws']} losses={results['losses']} capped={results['capped']} score={score:.4f}")
    print("Note: random-legal opponent is a smoke-test baseline, not an Elo estimate.")


if __name__ == "__main__":
    main()
