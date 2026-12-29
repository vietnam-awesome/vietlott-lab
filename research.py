"""Rebuild both studies offline, or refresh their validated draw histories."""
import argparse
import json
import logging
import math
import time
from collections import Counter
from pathlib import Path

import crawler
from draws import GAMES, from_source, read_csv, validate, write_csv

DATA = Path(__file__).parent / "data"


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


def source_info(game, draws, state):
    latest = draws[-1].number
    official = state["official_through"]
    reference = state["reference_through"]
    if not (0 <= official <= latest and 0 <= reference <= latest):
        raise ValueError("Verification markers exceed the draw history")
    extra = set(state.get("official_extra", []))
    if any(n <= official or n > latest for n in extra):
        raise ValueError("Invalid additional official draw IDs")
    confirmed = latest <= official or latest in extra
    if not confirmed and latest > reference:
        raise ValueError("Missing source for newest draw")
    return {"official": confirmed,
            "matched": confirmed and game.reference_first <= latest <= reference,
            "pending": latest - official - len(extra),
            "prizes": state["prizes"].get(f"{latest:05d}")}


def build(refresh=False, source_dir=None, root=DATA, audit=False, get=crawler.fetch,
          pause=time.sleep):
    state_path = root / "sources.json"
    states = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {}
    histories, report = {}, {}
    for name, game in GAMES.items():
        path = root / f"{name}.csv"
        old = read_csv(game, path) if path.exists() else []
        state = states.get(name, {"official_through": 0, "reference_through": 0, "prizes": {}})
        if source_dir:
            with (source_dir / game.source).open(encoding="utf-8") as stream:
                reference = from_source(game, stream)
            combined = {d.number: d for d in old}
            crawler.merge_rows(combined, reference, name + " local reference")
            draws = validate(game, combined.values())
            state["reference_through"] = max(state["reference_through"], reference[-1].number)
        elif refresh or audit:
            draws, state = crawler.sync(name, game, old, state, get, audit, pause)
        else:
            draws = old
        check_history(old, draws)
        histories[path] = draws
        states[name] = state
        report[name] = summarize(game, draws)
        report[name]["source"] = source_info(game, draws, state)

    # Both games must pass validation and comparison before writing any file.
    if refresh or audit or source_dir:
        for path, draws in histories.items():
            write_csv(path, draws)
        state_path.write_text(json.dumps(states, indent=2) + "\n", encoding="utf-8")
    (root / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--refresh", action="store_true", help="Sync from Vietlott and compare JSONL")
    mode.add_argument("--audit", action="store_true", help="Recheck every official archive page")
    mode.add_argument("--source-dir", type=Path, help="Import reference JSONL files from disk")
    build(**vars(parser.parse_args()))
