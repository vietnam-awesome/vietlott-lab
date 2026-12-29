"""Rebuild both studies offline, or refresh their validated draw histories."""
import argparse
import csv
import json
import math
import re
from collections import Counter
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from urllib.request import urlopen
from zoneinfo import ZoneInfo

DATA = Path(__file__).parent / "data"
SOURCE = "https://raw.githubusercontent.com/vietvudanh/vietlott-data/main/data/"
COLUMNS = ["id", "date", "n1", "n2", "n3", "n4", "n5", "n6", "bonus"]


@dataclass(frozen=True)
class Game:
    pool: int
    first: int
    weekdays: tuple[int, ...]
    source: str
    bonus: bool


GAMES = {
    "power655": Game(55, 1, (1, 3, 5), "power655.jsonl", True),
    "mega645": Game(45, 198, (2, 4, 6), "power645.jsonl", False),
}


@dataclass(frozen=True)
class Draw:
    number: int
    day: date
    main: tuple[int, ...]
    bonus: int | None = None


# See README for the source. Only the exact archived Mega row is repairable.
WRONG = ("00944", "2022-09-23", [1, 12, 21, 28, 30, 44])
CORRECT = ("00944", "2023-10-14", [8, 23, 30, 34, 38, 47, 10])


def parse(game, code, day, balls):
    if not isinstance(code, str) or not re.fullmatch(r"[0-9]{5}", code):
        raise ValueError(f"Invalid draw ID {code!r}")
    if not isinstance(balls, list) or any(type(n) is not int for n in balls):
        raise ValueError(f"Invalid numbers in #{code}")
    if game.bonus and (code, day, balls) == WRONG:
        code, day, balls = CORRECT
    if len(balls) != 6 + game.bonus or len(set(balls)) != len(balls):
        raise ValueError(f"Missing or repeated ball in #{code}")
    if min(balls) < 1 or max(balls) > game.pool:
        raise ValueError(f"Out-of-range ball in #{code}")
    return Draw(int(code), date.fromisoformat(day), tuple(sorted(balls[:6])),
                balls[6] if game.bonus else None)


def validate(game, rows):
    draws = sorted(rows, key=lambda d: d.number)
    if not draws:
        raise ValueError("Empty history")
    today = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    previous = date.min
    for expected, draw in enumerate(draws, game.first):
        if draw.number != expected:
            raise ValueError(f"Expected #{expected}, got #{draw.number}")
        if not previous < draw.day <= today or draw.day.weekday() not in game.weekdays:
            raise ValueError(f"Unexpected date for #{expected}: {draw.day}")
        previous = draw.day
    return draws


def from_source(game, lines):
    records = (json.loads(line) for line in lines)
    return validate(game, (parse(game, r["id"], r["date"], r["result"]) for r in records))


def read_csv(game, path):
    with path.open(encoding="utf-8", newline="") as stream:
        reader = csv.reader(stream)
        if next(reader, []) != COLUMNS:
            raise ValueError(f"Unexpected CSV header in {path}")
        draws = []
        for row in reader:
            if len(row) != len(COLUMNS) or bool(row[-1]) != game.bonus:
                raise ValueError(f"Invalid bonus column in {path}, line {reader.line_num}")
            balls = [int(n) for n in (row[2:] if game.bonus else row[2:-1])]
            draws.append(parse(game, row[0], row[1], balls))
        return validate(game, draws)


def write_csv(path, draws):
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(COLUMNS)
        for d in draws:
            writer.writerow([f"{d.number:05d}", d.day, *d.main, d.bonus])


def window_stats(draws, pool):
    counts = Counter(ball for d in draws for ball in d.main)
    return {"start": draws[0].day.isoformat(), "size": len(draws),
            "counts": [counts[n] for n in range(1, pool + 1)]}


def backtest(draws, pool, lookback=100):
    """For each target i, rank using draws [i-lookback, i) only."""
    trials = len(draws) - lookback
    if not 0 < lookback < len(draws):
        raise ValueError("Need a training window and at least one test draw")
    counts = Counter(n for d in draws[:lookback] for n in d.main)
    hits = {"hot": [0] * 7, "cold": [0] * 7}
    for i in range(lookback, len(draws)):
        # Break ties by smaller number for both strategies.
        for name, direction in (("hot", -1), ("cold", 1)):
            ranked = sorted(range(1, pool + 1), key=lambda n: direction * counts[n])
            matches = len(set(ranked[:6]).intersection(draws[i].main))
            hits[name][matches] += 1
        counts.subtract(draws[i - lookback].main)
        counts.update(draws[i].main)

    # Overlap with a uniform 6-subset follows Hypergeometric(pool, 6, 6).
    p = 6 / pool
    se = math.sqrt(6 * p * (1 - p) * (pool - 6) / (pool - 1) / trials)
    return {"lookback": lookback, "trials": trials, "start": draws[lookback].day.isoformat(),
            "hits": hits, "random": 6 * p, "margin95": 1.96 * se}


def summarize(game, draws):
    last = draws[-1]
    return {
        "pool": game.pool, "latest": f"{last.number:05d}", "end": last.day.isoformat(),
        "main": last.main, "bonus": last.bonus,
        "windows": [window_stats(draws[-n:], game.pool) for n in (10, 30, 100, 500)
                    if n < len(draws)] + [window_stats(draws, game.pool)],
        "test": backtest(draws, game.pool),
    }


def check_history(old, new):
    if new[:len(old)] != old:
        raise ValueError("History changed or shrank. Audit the upstream data before replacing it.")


def build(refresh=False, source_dir=None, root=DATA):
    histories, report = {}, {}
    for name, game in GAMES.items():
        path = root / f"{name}.csv"
        if source_dir:
            with (source_dir / game.source).open(encoding="utf-8") as stream:
                draws = from_source(game, stream)
        elif refresh:
            with urlopen(SOURCE + game.source, timeout=30) as stream:
                draws = from_source(game, stream)
        else:
            draws = read_csv(game, path)
        if (refresh or source_dir) and path.exists():
            check_history(read_csv(game, path), draws)
        histories[path] = draws
        report[name] = summarize(game, draws)
    # Do not overwrite either dataset if parsing, validation or analysis fails.
    for path, draws in histories.items():
        if refresh or source_dir:
            write_csv(path, draws)
    (root / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--refresh", action="store_true", help="Fetch the upstream JSONL files")
    mode.add_argument("--source-dir", type=Path, help="Import JSONL files from disk")
    build(**vars(parser.parse_args()))
