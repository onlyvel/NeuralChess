"""Download a bounded sample from Lichess's CC0 standard rated PGN archive."""
from __future__ import annotations
import argparse
import datetime as dt
import hashlib
import io
import json
import re
from pathlib import Path
from typing import BinaryIO

BASE_URL = "https://database.lichess.org/standard"
LICENSE_URL = "https://database.lichess.org/"
TIME_CONTROL_RE = re.compile(r"^(\d+)(?:\+(\d+))?$")

def previous_complete_month(now: dt.datetime | None = None) -> str:
    current = now or dt.datetime.now(dt.timezone.utc)
    previous = current.replace(day=1, hour=0, minute=0, second=0, microsecond=0) - dt.timedelta(days=1)
    return previous.strftime("%Y-%m")

def classify_time_control(value: str) -> str | None:
    match = TIME_CONTROL_RE.fullmatch(value.strip())
    if not match:
        return None
    seconds = int(match.group(1))
    if seconds <= 180: return "bullet"
    if seconds <= 600: return "blitz"
    if seconds <= 1800: return "rapid"
    return "classical"

def stable_split(game_key: str, eval_percent: int = 10) -> str:
    digest = hashlib.sha256(game_key.encode("utf-8")).digest()
    return "eval" if int.from_bytes(digest[:4], "big") % 100 < eval_percent else "train"

def game_is_eligible(game, allowed_controls: set[str], min_elo: int) -> bool:
    headers = game.headers
    if headers.get("Variant", "Standard").lower() != "standard": return False
    if headers.get("WhiteTitle", "").upper() == "BOT" or headers.get("BlackTitle", "").upper() == "BOT": return False
    if headers.get("Result") not in {"1-0", "0-1", "1/2-1/2"}: return False
    if classify_time_control(headers.get("TimeControl", "")) not in allowed_controls: return False
    try:
        if min(int(headers.get("WhiteElo", "0")), int(headers.get("BlackElo", "0"))) < min_elo: return False
    except ValueError:
        return False
    board = game.board()
    if board.chess960: return False
    for move in game.mainline_moves():
        if move not in board.legal_moves: return False
        board.push(move)
    return True

def sanitized_pgn(game) -> str:
    import chess.pgn
    keep = {"Event", "Site", "Date", "Round", "Result", "WhiteElo", "BlackElo", "TimeControl", "ECO", "Opening", "Termination"}
    clean_headers = {key: value for key, value in game.headers.items() if key in keep}
    clean_headers.update({"White": "White", "Black": "Black", "Variant": "Standard"})
    clean = chess.pgn.Game()
    clean.headers.clear()
    clean.headers.update(clean_headers)
    node = clean
    for move in game.mainline_moves():
        node = node.add_variation(move)
    return clean.accept(chess.pgn.StringExporter(headers=True, variations=False, comments=False)) + "\n\n"

class LimitedReader:
    def __init__(self, source: BinaryIO, limit: int):
        self.source, self.remaining, self.bytes_read = source, limit, 0
    def read(self, size: int = -1) -> bytes:
        if self.remaining <= 0: return b""
        if size < 0 or size > self.remaining: size = self.remaining
        data = self.source.read(size)
        self.remaining -= len(data)
        self.bytes_read += len(data)
        return data

def download(args: argparse.Namespace) -> dict:
    import requests
    import zstandard
    import chess.pgn
    month = args.month or previous_complete_month()
    if not re.fullmatch(r"\d{4}-\d{2}", month): raise ValueError("Month must use YYYY-MM format.")
    url = f"{BASE_URL}/lichess_db_standard_rated_{month}.pgn.zst"
    allowed = {item.strip() for item in args.time_controls.split(",") if item.strip()}
    if not allowed or not allowed <= {"bullet", "blitz", "rapid", "classical"}: raise ValueError("Invalid time controls.")
    if args.max_games < 1 or args.max_download_mb < 1: raise ValueError("Limits must be positive.")
    out = Path(args.output_dir)
    out.mkdir(parents=True, exist_ok=True)
    train_path, eval_path = out / "lichess-train.pgn", out / "lichess-eval.pgn"
    counts = {"seen": 0, "eligible": 0, "train": 0, "eval": 0, "bullet": 0, "blitz": 0, "rapid": 0, "classical": 0}
    response = requests.get(url, stream=True, timeout=(20, 90), headers={"User-Agent": "NeuralChess-Dataset-Prep/1.0"})
    response.raise_for_status()
    limited = LimitedReader(response.raw, args.max_download_mb * 1024 * 1024)
    decompressor = zstandard.ZstdDecompressor().stream_reader(limited, read_across_frames=True)
    text_stream = io.TextIOWrapper(decompressor, encoding="utf-8", errors="replace", newline="")
    try:
        with train_path.open("w", encoding="utf-8") as train_file, eval_path.open("w", encoding="utf-8") as eval_file:
            try:
                while counts["eligible"] < args.max_games:
                    game = chess.pgn.read_game(text_stream)
                    if game is None: break
                    counts["seen"] += 1
                    if not game_is_eligible(game, allowed, args.min_elo): continue
                    category = classify_time_control(game.headers.get("TimeControl", ""))
                    counts[category] += 1
                    key = "|".join((game.headers.get("Site", ""), game.headers.get("Date", ""), str(counts["seen"]), game.headers.get("Result", "")))
                    destination = eval_file if stable_split(key, args.eval_percent) == "eval" else train_file
                    destination.write(sanitized_pgn(game))
                    counts["eval" if destination is eval_file else "train"] += 1
                    counts["eligible"] += 1
            except zstandard.ZstdError:
                # A byte-limited download may end mid-frame. Keep only complete PGNs parsed so far.
                if limited.remaining > 0 or counts["eligible"] == 0:
                    raise
    finally:
        text_stream.close()
        response.close()
    if counts["eligible"] == 0:
        train_path.unlink(missing_ok=True)
        eval_path.unlink(missing_ok=True)
        raise RuntimeError("No eligible games collected; increase --max-download-mb or lower --min-elo.")
    metadata = {
        "source": "Lichess Open Database — standard rated games",
        "license": "CC0-1.0", "license_url": LICENSE_URL, "month": month, "archive_url": url,
        "compressed_bytes_read": limited.bytes_read, "download_limit_mb": args.max_download_mb,
        "counts": counts, "time_controls": sorted(allowed), "minimum_player_elo": args.min_elo,
        "eval_percent": args.eval_percent,
        "notes": "Player usernames and move comments removed. Deterministic train/eval split. No engine evaluation labels used."
    }
    (out / "dataset-metadata.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    return metadata

def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--month", default=None, help="Archive month YYYY-MM; defaults to latest complete month")
    parser.add_argument("--max-games", type=int, default=20000)
    parser.add_argument("--max-download-mb", type=int, default=512)
    parser.add_argument("--min-elo", type=int, default=1200)
    parser.add_argument("--time-controls", default="bullet,blitz,rapid")
    parser.add_argument("--eval-percent", type=int, default=10)
    parser.add_argument("--output-dir", default="datasets/lichess")
    args = parser.parse_args()
    if not 1 <= args.eval_percent <= 40: parser.error("--eval-percent must be between 1 and 40")
    return args

if __name__ == "__main__":
    print(json.dumps(download(parse_args()), indent=2))
