"""Public Vietlott result tables, latest draw feeds and secondary cross-check."""
import json
import logging
import re
import time
from datetime import datetime
from http.client import HTTPException
from urllib.request import Request, urlopen

from draws import from_source, parse, validate

ARCHIVE = "https://vietlott.vn/vi/san-pham/{}/ket-qua.html"
MEDIA = "https://media.vietlott.vn/vlp-results/draws/results/{}.json"
REFERENCE = "https://raw.githubusercontent.com/vietvudanh/vietlott-data/main/data/"
SLUG = {"power655": "power-6-55", "mega645": "mega-6-45"}
AGENT = "Vietlott-Lab/1.0 (+https://github.com/vietnam-awesome/vietlott-lab)"


class Conflict(ValueError):
    """Two valid records disagree. Never resolve this as a network failure."""


def fetch(url):
    request = Request(url, headers={"User-Agent": AGENT})
    with urlopen(request, timeout=15) as response:
        body = response.read(4_000_001)
    if len(body) > 4_000_000:
        raise ValueError("Oversized response")
    return body.decode("utf-8-sig")


def archive_page(game, html):
    # Use the result table only. The page also contains unrelated number lists.
    draws = []
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", html, re.S):
        if "mg-kq__id" not in row:
            continue
        code = re.search(r'data-jg-draw="([0-9]{5})"', row)
        day = re.search(r"\b[0-9]{2}\.[0-9]{2}\.[0-9]{4}\b", row)
        if not code or not day or "#" + code[1] not in row:
            raise ValueError("Unrecognized result row")
        balls = re.findall(r'<span class="mg-ball( mg-ball--sp)?">([0-9]{1,2})</span>', row)
        if [bool(special) for special, _ in balls] != [False] * 6 + [True] * game.bonus:
            raise ValueError(f"Unexpected ball layout in #{code[1]}")
        dt = datetime.strptime(day[0], "%d.%m.%Y").date()
        draws.append(parse(game, code[1], dt.isoformat(), [int(n) for _, n in balls]))
    if not draws:
        raise ValueError("No completed result rows")
    return validate(game, draws, first=draws[-1].number)


def archive(name, game, through, get=fetch, pause=time.sleep):
    """Read through the first previously verified draw, including any pending gap."""
    base = ARCHIVE.format(SLUG[name])
    recent = []
    page = 1
    while True:
        if page > 1:
            pause(1)
        rows = archive_page(game, get(base if page == 1 else f"{base}?page={page}"))
        if recent and rows[-1].number + 1 != recent[0].number:
            raise ValueError(f"Archive moved or skipped draws at page {page}")
        recent = rows + recent
        if rows[0].number <= max(1, through):
            return recent
        page += 1


def latest(game, raw):
    feed = json.loads(raw)
    if (feed["schemaVersion"] != 2 or feed["sync"]["state"] != "ok"
            or feed["runtt"] != 0 or feed["isSort"] is not True):
        raise ValueError("Live or incomplete draw")
    day = datetime.strptime(feed["live_date"], "%Y-%m-%d %H:%M:%S").date()
    if not isinstance(feed["kq"], list) or not all(
            isinstance(n, str) and re.fullmatch("[0-9]{2}", n) for n in feed["kq"]):
        raise ValueError("Unrecognized live numbers")
    draw = parse(game, feed["live_ky"], day.isoformat(), list(map(int, feed["kq"])))
    validate(game, [draw], first=draw.number)
    return draw, feed


def prizes(game, feed):
    # gtks is the Mega prize for this draw. next_gtks1 can already be reset.
    jackpots = [feed["gtks1"], feed["gtks2"]] if game.bonus else [feed["gtks"]]
    winners = feed["slgj"] if game.bonus else [feed["slgj"]]
    if (not isinstance(winners, list) or len(winners) != len(jackpots)
            or len(feed["slg"]) != 3 or len(feed["gt"]) != 3):
        raise ValueError("Unexpected number of prize tiers")
    values = jackpots + feed["gt"]
    counts = winners + feed["slg"]
    if (any(type(v) is not int or v <= 0 for v in values)
            or any(type(n) is not int or n < 0 for n in counts)):
        raise ValueError("Invalid prize amounts or counts")
    # Each jackpot is a shared pot. Fixed awards are per winning entry.
    total = sum(value for value, n in zip(jackpots, winners) if n)
    total += sum(value * n for value, n in zip(feed["gt"], feed["slg"]))
    return {"amounts": values, "counts": counts, "gross_vnd": total}


def optional(label, load):
    try:
        return load()
    except Conflict:
        raise
    except (OSError, HTTPException, ValueError, KeyError, TypeError) as error:
        logging.warning("%s unavailable (%s)", label, type(error).__name__)
        return None


def merge_rows(known, rows, label):
    for row in rows:
        previous = known.get(row.number)
        if previous is not None and previous != row:
            raise Conflict(f"{label} #{row.number:05d}: {previous} != {row}")
        known[row.number] = row


def sync(name, game, old, state, get=fetch, audit=False, pause=time.sleep):
    """Reconcile by draw ID, keeping existing history immutable."""
    previous = state["official_through"]
    history = {d.number: d for d in old}
    official = {}
    table = optional(name + " archive", lambda: archive(
        name, game, 0 if audit else previous, get, pause))
    if audit and (not table or table[-1].number < previous):
        raise ValueError(f"{name}: full archive unavailable")
    merge_rows(official, table or [], name + " archive")
    live = optional(name + " media", lambda: latest(game, get(MEDIA.format(name))))
    awards = dict(state["prizes"])
    if live:
        draw, feed = live
        merge_rows(official, [draw], name + " media")
        tiers = optional(name + " prizes", lambda: prizes(game, feed))
        if tiers:
            code = f"{draw.number:05d}"
            if awards.setdefault(code, tiers) != tiers:
                raise Conflict(f"{name} #{code}: prize data changed")
    merge_rows(history, official.values(), name + " official")

    def reference():
        return from_source(game, get(REFERENCE + game.source).splitlines())

    secondary = optional(name + " reference", reference)
    if not official and not secondary:
        raise ValueError(f"{name}: no usable source")
    if secondary:
        merge_rows(history, secondary, name + " reference")
    draws = validate(game, history.values())
    # The JSON feed can confirm the latest draw while older fallback rows
    # still await an archive replay. Retain that evidence across outages.
    verified = set(state.get("official_extra", [])) | official.keys()
    through = previous
    while through + 1 in verified:
        through += 1
    extra = sorted(number for number in verified if number > through)
    checked = max(state["reference_through"], secondary[-1].number if secondary else 0)
    if through < draws[-1].number:
        logging.warning("%s: pending official confirmation after #%05d", name, through)
    logging.info("%s: official through #%05d, reference through #%05d, stored through #%05d",
                 name, through, checked, draws[-1].number)
    return draws, {"official_through": through, "reference_through": checked,
                   "official_extra": extra, "prizes": awards}
