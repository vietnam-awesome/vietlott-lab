import {isDeepStrictEqual} from 'node:util';
import {header, parseDraw} from '../statistics.mjs';

export const games = {
  power655: {pool: 55, weekdays: [2, 4, 6], slug: 'power-6-55', file: 'power655.jsonl', first: 1},
  mega645: {pool: 45, weekdays: [0, 3, 5], slug: 'mega-6-45', file: 'power645.jsonl', first: 198}
};

const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'});

export function validate(game, rows, first = 1, today = calendar.format(new Date())) {
  const draws = [...rows].sort((a, b) => Number(a.id) - Number(b.id));
  if (!draws.length || first < 1) throw new Error('Empty or invalid history');
  let previous = '';
  for (const [i, draw] of draws.entries()) {
    if (Number(draw.id) !== first + i) throw new Error('Expected draw #' + (first + i));
    const weekday = new Date(draw.day * 86400000).getUTCDay();
    if (draw.date <= previous || draw.date > today || !game.weekdays.includes(weekday)) {
      throw new Error('Unexpected date for #' + draw.id + ' on ' + draw.date);
    }
    previous = draw.date;
  }
  return draws;
}

export function asCSV(draws) {
  const lines = draws.map(d => [d.id, d.date, ...d.main, d.bonus].join(','));
  return [header, ...lines, ''].join('\n');
}

export function referenceDraw(game, {id, date, result}) {
  // Only the exact erroneous Mega record in the Power JSONL gets this repair.
  if (game.pool === 55 && id === '00944' && date === '2022-09-23' &&
      isDeepStrictEqual(result, [1, 12, 21, 28, 30, 44])) {
    return parseDraw(game, id, '2023-10-14', [8, 23, 30, 34, 38, 47, 10]);
  }
  return parseDraw(game, id, date, result);
}

export function referenceRows(game, raw) {
  const rows = raw.trim().split(/\r?\n/).map(line => referenceDraw(game, JSON.parse(line)));
  return validate(game, rows, game.first);
}

export class Conflict extends Error {}

export function reconcile(game, old, state, {archive = [], live, reference = []}) {
  const history = new Map(old.map(draw => [draw.id, draw]));
  const verified = new Set(state.official_extra ?? []);
  const prizes = {...state.prizes};
  const merge = (draw, source) => {
    const saved = history.get(draw.id);
    if (saved && !isDeepStrictEqual(draw, saved)) {
      throw new Conflict(game.slug + ' ' + source + ' conflicts with stored draw #' + draw.id);
    }
    history.set(draw.id, draw);
    if (source !== 'reference') verified.add(Number(draw.id));
  };
  if (!archive.length && !live && !reference.length) throw new Error(game.slug + ': no usable source');
  for (const row of archive) merge(row, 'archive');
  if (live) {
    const {draw, tiers} = live;
    merge(draw, 'media');
    if (tiers) {
      if (prizes[draw.id] && !isDeepStrictEqual(prizes[draw.id], tiers)) {
        throw new Conflict(game.slug + ' prize data changed for #' + draw.id);
      }
      prizes[draw.id] = tiers;
    }
  }
  for (const row of reference) merge(row, 'reference');
  const draws = validate(game, history.values());
  let through = state.official_through;
  while (verified.has(through + 1)) through++;
  // A media feed may confirm the last draw while older rows await archive replay.
  const extra = [...verified].filter(n => n > through).sort((a, b) => a - b);
  return {draws, state: {
    official_through: through,
    reference_through: Math.max(state.reference_through, Number(reference.at(-1)?.id ?? 0)),
    official_extra: extra,
    prizes
  }};
}

export function sourceInfo(game, draws, state) {
  const last = draws.at(-1).id;
  const latest = Number(last);
  const {official_through: official, reference_through: ref, official_extra: extra = []} = state;
  if (![official, ref].every(n => Number.isInteger(n) && n >= 0 && n <= latest) ||
      !Array.isArray(extra) || extra.some(n => !Number.isInteger(n) || n <= official || n > latest) ||
      new Set(extra).size !== extra.length) throw new Error('Invalid verification markers');
  const confirmed = latest <= official || extra.includes(latest);
  if (!confirmed && latest > ref) throw new Error('Missing source for #' + last);
  return {official: confirmed, matched: confirmed && game.first <= latest && latest <= ref,
    pending: latest - official - extra.length, prizes: state.prizes[last] ?? null};
}
