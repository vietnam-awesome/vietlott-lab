import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

import draws as lab
import research

POWER = lab.GAMES["power655"]
MEGA = lab.GAMES["mega645"]


class HistoryTests(unittest.TestCase):
    def test_pinned_correction(self):
        power = lab.reference_draw(POWER, *lab.WRONG)
        self.assertEqual(power, lab.parse(POWER, *lab.CORRECT))
        self.assertEqual(power.day, date(2023, 10, 14))
        self.assertEqual(power.bonus, 10)
        mega = lab.parse(MEGA, *lab.WRONG)
        self.assertEqual(mega.day, date(2022, 9, 23))
        self.assertIsNone(mega.bonus)
        with self.assertRaises(ValueError):
            lab.reference_draw(POWER, "00944", "2022-09-23", [1, 12, 21, 28, 30, 45])

    def test_invalid_balls(self):
        for balls in ([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 6],
                      [1, 2, 3, 4, 5, 6, 56], [True, 2, 3, 4, 5, 6, 7]):
            with self.subTest(balls=balls), self.assertRaises(ValueError):
                lab.parse(POWER, "00001", "2017-08-01", balls)

    def test_history_sequence(self):
        def draw(code, day):
            return lab.parse(POWER, code, day, [1, 2, 3, 4, 5, 6, 7])

        first = draw("00001", "2017-08-01")
        for tail in (first, draw("00003", "2017-08-03"), draw("00002", "2017-08-01"),
                     draw("00002", "2017-08-02"), draw("00002", "2099-01-01")):
            with self.subTest(tail=tail), self.assertRaises(ValueError):
                lab.validate(POWER, [first, tail])

    def test_refresh_requires_unchanged_prefix(self):
        research.check_history([1, 2], [1, 2, 3])
        for new in ([1], [1, 3]):
            with self.assertRaises(ValueError):
                research.check_history([1, 2], new)

    def test_snapshot(self):
        saved = json.loads((research.DATA / "report.json").read_text())
        for name, game in lab.GAMES.items():
            draws = lab.read_csv(game, research.DATA / f"{name}.csv")
            expected = research.summarize(game, draws)
            state = json.loads((research.DATA / "sources.json").read_text())[name]
            expected["source"] = research.source_info(game, draws, state)
            self.assertEqual(saved[name], json.loads(json.dumps(expected)))
            for window in expected["windows"]:
                self.assertEqual(sum(window["counts"]), 6 * window["size"])
            for hist in expected["test"]["hits"].values():
                self.assertEqual(sum(hist), len(draws) - 100)

    def test_failed_import_leaves_both_histories_untouched(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            rows = lab.read_csv(POWER, research.DATA / "power655.csv")[:102]
            lab.write_csv(root / "power655.csv", rows[:-1])
            source = [json.dumps(dict(id=f"{d.number:05d}", date=str(d.day),
                                      result=[*d.main, d.bonus])) for d in rows]
            (root / POWER.source).write_text("\n".join(source))
            (root / MEGA.source).write_text("invalid")
            with self.assertRaises(json.JSONDecodeError):
                research.build(source_dir=root, root=root)
            self.assertEqual(lab.read_csv(POWER, root / "power655.csv"), rows[:-1])
            self.assertFalse((root / "report.json").exists())


class StudyTests(unittest.TestCase):
    def test_bonus_excluded_even_when_smaller(self):
        draw = lab.parse(POWER, "00001", "2017-08-01", [7, 6, 5, 4, 3, 2, 1])
        self.assertEqual(research.window_stats([draw], 55)["counts"][:7], [0] + [1] * 6)

    def test_strictly_past_window_and_eviction(self):
        low = lab.Draw(1, date(2020, 1, 1), tuple(range(1, 7)))
        high = lab.Draw(2, date(2020, 1, 2), tuple(range(7, 13)))
        result = research.backtest([low, high, low], 12, lookback=1)
        self.assertEqual(result["hits"]["hot"][0], 2)
        self.assertEqual(result["hits"]["cold"][6], 2)
        self.assertEqual(result["random"], 3)

    def test_tie_break_and_small_sample(self):
        a = lab.Draw(1, date(2020, 1, 1), tuple(range(1, 7)))
        b = lab.Draw(2, date(2020, 1, 2), tuple(range(7, 13)))
        result = research.backtest([a, b, a], 12, lookback=2)
        self.assertEqual(result["hits"]["hot"][6], 1)
        with self.assertRaises(ValueError):
            research.backtest([a, b], 12, lookback=2)
