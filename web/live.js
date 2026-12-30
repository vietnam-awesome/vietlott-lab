import {products, feedDraws, mainDraw, prizes} from '../src/results.js';
import {nextSlot} from '../src/schedule.js';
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
  if (feed.schemaVersion !== 2) throw Error('Unconfirmed feed');
  // During publication next_ky may already refer to the following draw.
  // Keep waiting for sync.ky and ignore the unconfirmed payload entirely.
  if (
    feed.sync?.state === 'waiting' &&
    typeof feed.sync.ky === 'string' &&
    (products[game]?.fast ? /^\d{7}$/ : /^\d{5}$/).test(feed.sync.ky)
  ) {
    return {drawing: true, waiting: feed.sync.ky};
  }
  if (feed.sync?.state !== 'ok') throw Error('Unconfirmed feed');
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
  // Just after Bingo18 publication, Vietlott can expose a one-minute placeholder
  // for the same next ID before replacing it with the actual draw time.
  const lastTime = vietnamTime(stamps[0]);
  if (game === 'bingo18' && next && nextTime === lastTime + 60000 &&
      nextSlot(game, lastTime - 1) === lastTime) {
    return {recent, payout, next: null, recheckAt: nextTime, checked: now};
  }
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

// A changed next_date is not evidence that the due draw was published.
// Pass a complete result here only after it has passed the overlap checks.
export function pendingDraw(pending, previous, result, now = Date.now()) {
  const latest = result?.recent?.[0]?.id;
  if (pending && (!latest || latest < pending.id)) return pending;
  if (previous?.next?.at <= now && (!latest || latest < previous.next.id))
    return {id: previous.next.id, since: previous.next.at};
  if (result?.waiting && (!previous || result.waiting > previous.recent[0].id))
    return {id: result.waiting, since: now};
  if (result?.next?.at <= now) return {id: result.next.id, since: result.next.at};
  return null;
}

// Wait for the advertised event. On long breaks, recheck the schedule
// periodically in case Vietlott moves the draw.
const scheduleCheck = 30 * 60_000;

export function delayUntilCheck(game, result, now = Date.now(), waitingSince = now) {
  const remaining = result?.next?.at - now;
  const fast = products[game]?.fast;
  if (result?.drawing || remaining <= 0) {
    const elapsed = now - Math.min(waitingSince, result?.next?.at ?? now);
    const retry = elapsed >= 600_000 ? 60_000 : elapsed >= 120_000 ? 30_000 : fast ? 5_000 : 10_000;
    // A revised deadline can shorten the retry, but never defer it.
    return remaining > 0 ? Math.min(retry, remaining) : retry;
  }
  if (result?.recheckAt > now) return Math.min(30000, result.recheckAt - now);
  if (result?.recheckAt > now - 60000) return 5000;
  if (!Number.isFinite(remaining)) return fast ? 30_000 : 300_000;
  return Math.min(remaining, scheduleCheck);
}

export function retryDelay(game, previous, failures, now = Date.now()) {
  const remaining = previous?.next?.at - now;
  const base = products[game]?.fast ? 5_000 : 10_000;
  const retry = Math.min(60_000, base * 2 ** Math.min(4, failures - 1));
  return remaining > 0 ? Math.min(remaining, retry) : retry;
}

export async function fetchLatest(game, signal, previous, archive, now = Date.now()) {
  const fast = products[game]?.fast;
  const known = previous?.recent ?? archive;
  async function read(url) {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), cache: 'no-store',
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    });
    if (!response.ok) throw Error('Feed unavailable');
    return readLive(game, await response.json(), Math.max(now, Date.now()));
  }
  let direct;
  try {
    direct = await read(resultURL(game));
  } catch (error) {
    if (!fast || signal.aborted) throw error;
  }
  if (!fast || direct?.drawing) return direct;
  if (direct) {
    const latest = direct.recent[0];
    if (latest.id >= known[0].id) {
      mergeRecent(known, direct.recent);
      if (latest.id > known[0].id || direct.next?.at > now) return direct;
    }
  }
  try {
    const url = 'https://raw.githubusercontent.com/vietnam-awesome/vietlott-lab/fast-data/' + game + '.json';
    const snapshot = await read(url);
    if (!snapshot.drawing && snapshot.recent[0].id > known[0].id) {
      mergeRecent(known, snapshot.recent);
      if (direct) mergeRecent(direct.recent, snapshot.recent);
      return {...snapshot, mirrored: true};
    }
  } catch (error) {
    if (signal.aborted) throw error;
  }
  if (direct) return direct;
  throw Error('No newer verified draw');
}
