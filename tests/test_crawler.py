"""Offline fixtures for the public HTML and schema v2 JSON feeds."""
import json
import shutil
import tempfile
import unittest
from pathlib import Path

import crawler
import draws
import research

POWER = draws.GAMES["power655"]
MEGA = draws.GAMES["mega645"]
A = draws.parse(POWER, "00001", "2017-08-01", [5, 10, 14, 23, 24, 38, 35])
B = draws.parse(POWER, "00002", "2017-08-03", [1, 2, 3, 4, 5, 6, 7])
C = draws.parse(POWER, "00003", "2017-08-05", [1, 2, 3, 4, 5, 8, 6])
ARCHIVE = crawler.ARCHIVE.format("power-6-55")
MEDIA = crawler.MEDIA.format("power655")
REFERENCE = crawler.REFERENCE + POWER.source


def table(*rows):
    result = []
    for row in rows:
        balls = "".join(f'<span class="mg-ball">{n:02d}</span>' for n in row.main)
        if row.bonus:
            balls += f'<span class="mg-ball mg-ball--sp">{row.bonus:02d}</span>'
        result.append(f'<tr><th><span class="mg-kq__id">#{row.number:05d}</span></th>'
                      f'<td>Ngày {row.day:%d.%m.%Y}</td><td>{balls}</td>'
                      f'<td><button data-jg-draw="{row.number:05d}"></button></td></tr>')
    return "<table>" + "".join(result) + "</table>"


def reference(*rows):
    return "\n".join(json.dumps({"id": f"{r.number:05d}", "date": str(r.day),
                                 "result": [*r.main, r.bonus]}) for r in rows)


def feed(row):
    return dict(schemaVersion=2, runtt=0, sync={"state": "ok"}, isSort=True,
                live_ky=f"{row.number:05d}", live_date=f"{row.day} 18:00:00",
                kq=[f"{n:02d}" for n in (*row.main, row.bonus)],
                gtks1=1000, gtks2=100, slgj=[0, 2], gt=[10, 2, 1], slg=[3, 4, 5])


def state(through=1):
    return {"official_through": through, "reference_through": 1, "prizes": {}}


def sync(sources, old=(A,), previous=None, **kwargs):
    def get(url):
        if url not in sources:
            raise TimeoutError(url)
        return sources[url]
    return crawler.sync("power655", POWER, old, previous or state(), get,
                        pause=lambda _: None, **kwargs)


class OfficialTests(unittest.TestCase):
    def test_archive_and_special_ball(self):
        self.assertEqual(crawler.archive_page(POWER, table(B, A)), [A, B])
        with self.assertRaises(ValueError):
            crawler.archive_page(POWER, table(A).replace(" mg-ball--sp", ""))
        mega = draws.parse(MEGA, "00001", "2016-07-20", [1, 2, 3, 4, 5, 6])
        self.assertEqual(crawler.archive_page(MEGA, table(mega)), [mega])

    def test_pagination_to_previous_verified_row(self):
        pages = {ARCHIVE: table(C, B), ARCHIVE + "?page=2": table(A)}
        rows, markers = sync(pages)
        self.assertEqual(rows, [A, B, C])
        self.assertEqual(markers["official_through"], 3)
        self.assertEqual(markers["reference_through"], 1)

    def test_repeated_page_rejected(self):
        with self.assertRaises(ValueError):
            crawler.archive("power655", POWER, 1, lambda url: table(C, B), lambda _: None)

    def test_media_alone_and_split_jackpot(self):
        rows, markers = sync({MEDIA: json.dumps(feed(B))})
        self.assertEqual(rows, [A, B])
        self.assertEqual(markers["official_through"], 2)
        self.assertEqual(markers["prizes"]["00002"]["gross_vnd"], 143)

    def test_mega_prize_before_reset(self):
        raw = dict(gtks=23449764000, next_gtks1=12000000000, slgj=1,
                   gt=[10000000, 300000, 30000], slg=[24, 1253, 21205])
        self.assertEqual(crawler.prizes(MEGA, raw)["gross_vnd"], 24701814000)
        with self.assertRaises(ValueError):
            crawler.prizes(MEGA, dict(raw, slgj=-1))

    def test_live_or_incomplete_draw_is_not_final(self):
        for patch in ({"runtt": 1}, {"isSort": False}, {"sync": {"state": "pending"}},
                      {"kq": ["01"]}, {"kq": ["01"] * 7}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                crawler.latest(POWER, json.dumps(feed(B) | patch))


class ReconciliationTests(unittest.TestCase):
    def test_cross_check_and_lagging_reference(self):
        rows, markers = sync({ARCHIVE: table(B, A), REFERENCE: reference(A)})
        self.assertEqual(rows, [A, B])
        self.assertFalse(research.source_info(POWER, rows, markers)["matched"])
        rows, markers = sync({REFERENCE: reference(A, B)}, rows, markers)
        self.assertTrue(research.source_info(POWER, rows, markers)["matched"])

    def test_fallback_then_recovery(self):
        for failure in ({}, {ARCHIVE: "unavailable", MEDIA: "{}"}, {ARCHIVE: table(A)}):
            rows, pending = sync(failure | {REFERENCE: reference(A, B)})
            self.assertEqual(rows, [A, B])
            self.assertEqual(research.source_info(POWER, rows, pending)["pending"], 1)
            rows, verified = sync({ARCHIVE: table(B, A)}, rows, pending)
            self.assertTrue(research.source_info(POWER, rows, verified)["matched"])

    def test_latest_official_after_a_gap(self):
        rows, pending = sync({MEDIA: json.dumps(feed(C)), REFERENCE: reference(A, B, C)})
        info = research.source_info(POWER, rows, pending)
        self.assertEqual(info["pending"], 1)
        self.assertTrue(info["matched"])
        rows, recovered = sync({ARCHIVE: table(C, B, A)}, rows, pending)
        self.assertEqual(recovered["official_through"], 3)
        self.assertEqual(recovered["official_extra"], [])

    def test_conflicting_sources_or_local_history_fail_closed(self):
        other = draws.Draw(B.number, B.day, B.main, 9)
        for sources in ({ARCHIVE: table(B, A), REFERENCE: reference(A, other)},
                        {ARCHIVE: table(B, A), MEDIA: json.dumps(feed(other))},
                        {REFERENCE: reference(A, other)}, {ARCHIVE: table(other, A)}):
            with self.assertRaises(crawler.Conflict):
                sync(sources, old=[A, B], previous=state(2))

    def test_invalid_reference_does_not_block_primary(self):
        rows, markers = sync({ARCHIVE: table(B, A), REFERENCE: "broken"})
        self.assertEqual(rows, [A, B])
        self.assertEqual(markers["reference_through"], 1)

    def test_no_usable_source_or_gap(self):
        for sources in ({}, {MEDIA: json.dumps(feed(C))}, {REFERENCE: reference(A, C)}):
            with self.assertRaises(ValueError):
                sync(sources)

    def test_full_audit_requires_real_archive(self):
        with self.assertRaises(ValueError):
            sync({REFERENCE: reference(A, B)}, audit=True)

    def test_conflict_in_second_game_does_not_publish_first(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "data"
            shutil.copytree(research.DATA, root)
            # Force exact markers independent of later production snapshots.
            states = {}
            for name, game in draws.GAMES.items():
                states[name] = state(draws.read_csv(game, root / f"{name}.csv")[-1].number)
            (root / "sources.json").write_text(json.dumps(states))
            before = {p: p.read_bytes() for p in root.iterdir()}

            def get(url):
                key = "power655" if "power-6-55" in url else "mega645"
                if not url.startswith("https://vietlott.vn/"):
                    raise TimeoutError()
                row = draws.read_csv(draws.GAMES[key], root / f"{key}.csv")[-1]
                if key == "mega645":
                    numbers = tuple(n for n in range(1, 46) if n not in row.main)[:6]
                    row = draws.Draw(row.number, row.day, numbers)
                return table(row)

            with self.assertRaises(crawler.Conflict):
                research.build(refresh=True, root=root, get=get)
            self.assertEqual(before, {p: p.read_bytes() for p in root.iterdir()})
