"""Streaming PGN dataset using the same 18-plane and 20,480-action schema."""
from __future__ import annotations

from pathlib import Path
from typing import Iterator

import chess
import chess.pgn
import numpy as np
import torch
from torch.utils.data import IterableDataset


PIECE_CHANNEL = {
    chess.PAWN: 0,
    chess.KNIGHT: 1,
    chess.BISHOP: 2,
    chess.ROOK: 3,
    chess.QUEEN: 4,
    chess.KING: 5,
}
PROMOTION_SLOT = {
    None: 0,
    chess.QUEEN: 1,
    chess.ROOK: 2,
    chess.BISHOP: 3,
    chess.KNIGHT: 4,
}


def canonical_cell(square: chess.Square, turn: chess.Color) -> int:
    file_index = chess.square_file(square)
    rank_index = chess.square_rank(square)
    if turn == chess.WHITE:
        row, column = 7 - rank_index, file_index
    else:
        row, column = rank_index, 7 - file_index
    return row * 8 + column


def encode_position(board: chess.Board) -> np.ndarray:
    planes = np.zeros((18, 8, 8), dtype=np.float32)
    for square, piece in board.piece_map().items():
        cell = canonical_cell(square, board.turn)
        row, column = divmod(cell, 8)
        channel = PIECE_CHANNEL[piece.piece_type]
        if piece.color != board.turn:
            channel += 6
        planes[channel, row, column] = 1.0

    own = board.turn
    enemy = not own
    if board.has_kingside_castling_rights(own):
        planes[12].fill(1)
    if board.has_queenside_castling_rights(own):
        planes[13].fill(1)
    if board.has_kingside_castling_rights(enemy):
        planes[14].fill(1)
    if board.has_queenside_castling_rights(enemy):
        planes[15].fill(1)
    if board.ep_square is not None:
        row, column = divmod(canonical_cell(board.ep_square, board.turn), 8)
        planes[16, row, column] = 1.0
    planes[17].fill(min(board.halfmove_clock, 100) / 100.0)
    return planes


def action_index(move: chess.Move, turn: chess.Color) -> int:
    source = canonical_cell(move.from_square, turn)
    target = canonical_cell(move.to_square, turn)
    promotion = PROMOTION_SLOT.get(move.promotion)
    if promotion is None:
        raise ValueError(f"Unsupported promotion piece: {move.promotion}")
    return (source * 64 + target) * 5 + promotion


def outcome_for_turn(result: str, turn: chess.Color) -> float:
    if result == "1/2-1/2":
        return 0.0
    white_result = 1.0 if result == "1-0" else -1.0
    return white_result if turn == chess.WHITE else -white_result


class PgnPositionDataset(IterableDataset):
    def __init__(self, pgn_path: str | Path, max_games: int = 0) -> None:
        super().__init__()
        self.pgn_path = str(pgn_path)
        self.max_games = max_games

    def __iter__(self) -> Iterator[tuple[torch.Tensor, ...]]:
        with open(self.pgn_path, "r", encoding="utf-8", errors="replace") as source:
            game_count = 0
            while self.max_games <= 0 or game_count < self.max_games:
                game = chess.pgn.read_game(source)
                if game is None:
                    break
                game_count += 1
                result = game.headers.get("Result", "*")
                if result not in {"1-0", "0-1", "1/2-1/2"}:
                    continue

                board = game.board()
                moves = list(game.mainline_moves())
                for move in moves:
                    if move not in board.legal_moves:
                        break
                    features = encode_position(board)
                    label = action_index(move, board.turn)
                    legal_mask = np.zeros(20480, dtype=np.bool_)
                    for legal_move in board.legal_moves:
                        legal_mask[action_index(legal_move, board.turn)] = True
                    value = outcome_for_turn(result, board.turn)
                    yield (
                        torch.from_numpy(features),
                        torch.tensor(label, dtype=torch.long),
                        torch.tensor([value], dtype=torch.float32),
                        torch.from_numpy(legal_mask),
                    )
                    board.push(move)
