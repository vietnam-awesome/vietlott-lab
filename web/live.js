import {products, feedDraws, mainDraw, prizes} from '../src/results.js';
import {dayNumber} from '../statistics.mjs';

const pools = {power655: 55, mega645: 45};
const timePattern = /^\d{4}-\d\d-\d\d (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
export function vietnamTime(stamp) {
  if (typeof stamp !== 'string' || !timePattern.test(stamp)) return NaN;
  try {
    dayNumber(stamp.slice(0, 10));
  } catch {
    return NaN;
  }
  return Date.parse(stamp.replace(' ', 'T') + '+07:00');
}

export function resultURL(game) {
  if (!Object.hasOwn(products, game) && !Object.hasOwn(pools, game)) throw Error('Unknown product');
  return 'https://media.vietlott.vn/vlp-results/draws/results/' + game + '.json';
}

const equal = (a, b) => a.date === b.date && a.values.join() === b.values.join();

// Only accept complete official draws. The next draw time is advisory, never a result.
export function readLive(game, feed, now = Date.now()) {
  if (feed.schemaVersion !== 2 || feed.sync?.state !== 'ok') throw Error('Unconfirmed feed');
  if (feed.runtt === 1) return {drawing: true};
  let draws, stamps, payout;
  if (pools[game]) {
    const config = {pool: pools[game]};
    const d = mainDraw(config, feed);
    draws = [{...d, values: d.bonus === null ? d.main : [...d.main, d.bonus]}];
    stamps = [feed.live_date];
    try {
      payout = prizes(config, feed);
    } catch {
      /* A payout can arrive after the result. */
    }
  } else {
    draws = feedDraws(game, feed);
    stamps = [
      products[game].fast ? feed.lastResult.date : feed.live_date,
      ...(feed.recent ?? []).map((d) => d.date),
    ];
  }
  const records = new Map();
  for (const [index, draw] of draws.entries()) {
    const stamp = stamps[index];
    const time = vietnamTime(stamp);
    if (!Number.isFinite(time) || time > now || time > vietnamTime(stamps[0]) || draw.id > draws[0].id)
      throw Error('Invalid result time');
    if (records.has(draw.id) && !equal(records.get(draw.id), draw)) throw Error('Inconsistent feed');
    records.set(draw.id, {id: draw.id, date: draw.date, values: draw.values, time: stamp.slice(11, 16)});
  }
  const recent = [...records.values()].sort((a, b) => b.id - a.id);
  const nextTime = vietnamTime(feed.next_date);
  const next =
    nextTime > vietnamTime(stamps[0]) &&
    typeof feed.next_ky === 'string' &&
    feed.next_ky.length === recent[0].id.length &&
    /^\d+$/.test(feed.next_ky) &&
    Number(feed.next_ky) === Number(recent[0].id) + 1
      ? {id: feed.next_ky, stamp: feed.next_date, at: nextTime}
      : null;
  return {recent, payout, next, checked: now};
}

export function mergeRecent(saved, official) {
  const seen = new Map(saved.map((d) => [d.id, d]));
  if (official[0].id < saved[0].id) throw Error('Outdated feed');
  for (const draw of official) {
    const prior = seen.get(draw.id);
    if (prior && !equal(draw, prior)) throw Error('Conflicting draw');
    seen.set(draw.id, draw);
  }
  const rows = [...seen.values()].sort((a, b) => b.id - a.id);
  if (rows.some((d, i) => i && d.date > rows[i - 1].date)) throw Error('Invalid sequence');
  return rows.slice(0, 30);
}

export function delayUntilCheck(game, result, now = Date.now()) {
  if (result?.drawing) return 15000;
  const remaining = result?.next?.at - now;
  if (remaining <= 0) return 15000;
  const normal = products[game]?.fast ? 30000 : 300000;
  return Number.isFinite(remaining) ? Math.min(normal, Math.max(5000, remaining + 1500)) : normal;
}
