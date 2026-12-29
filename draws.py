"""Shared draw schema and history validation."""
import csv
import json
import re
from dataclasses import dataclass
from datetime import date, datetime
from zoneinfo import ZoneInfo

COLUMNS = ["id", "date", "n1", "n2", "n3", "n4", "n5", "n6", "bonus"]


@dataclass(frozen=True)
class Game:
    pool: int
    reference_first: int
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
    if len(balls) != 6 + game.bonus or len(set(balls)) != len(balls):
        raise ValueError(f"Missing or repeated ball in #{code}")
    if min(balls) < 1 or max(balls) > game.pool:
        raise ValueError(f"Out-of-range ball in #{code}")
    return Draw(int(code), date.fromisoformat(day), tuple(sorted(balls[:6])),
                balls[6] if game.bonus else None)


def validate(game, rows, first=1):
    draws = sorted(rows, key=lambda d: d.number)
    if first < 1 or not draws:
        raise ValueError("Empty history")
    today = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    previous = date.min
    for expected, draw in enumerate(draws, first):
        if draw.number != expected:
            raise ValueError(f"Expected #{expected}, got #{draw.number}")
        if not previous < draw.day <= today or draw.day.weekday() not in game.weekdays:
            raise ValueError(f"Unexpected date for #{expected}: {draw.day}")
        previous = draw.day
    return draws


def reference_draw(game, code, day, balls):
    # Only the reference source ever gets this historical repair.
    if game.bonus and (code, day, balls) == WRONG and all(type(n) is int for n in balls):
        return parse(game, *CORRECT)
    return parse(game, code, day, balls)


def from_source(game, lines):
    records = (json.loads(line) for line in lines)
    draws = (reference_draw(game, r["id"], r["date"], r["result"]) for r in records)
    return validate(game, draws, first=game.reference_first)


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
