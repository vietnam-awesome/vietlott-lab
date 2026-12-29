// Version 1. Keep picks reproducible across browsers and archive refreshes.
export function predict(game, id) {
  let state = 2166136261;
  for (const c of 'eplus-v1/' + game + '/' + Number(id))
    state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  function index(size) {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return Math.floor(((x ^ (x >>> 14)) >>> 0) / 4294967296 * size);
  }
  if (game === 'bingo18') return Array.from({length: 3}, () => index(6) + 1);
  if (game.startsWith('max'))
    return Array.from({length: 2}, () => String(index(1000)).padStart(3, '0'));
  const size = {power655: 55, mega645: 45, lotto535: 35, keno: 80}[game];
  const pool = Array.from({length: size}, (_, i) => i + 1);
  const count = game === 'keno' ? 20 : game === 'lotto535' ? 5 : 6;
  const picks = Array.from({length: count}, () => pool.splice(index(pool.length), 1)[0]);
  picks.sort((a, b) => a - b);
  if (game === 'power655') picks.push(pool[index(pool.length)]);
  if (game === 'lotto535') picks.push(index(12) + 1);
  return picks;
}

export function compare(game, picks, values) {
  const extra = game === 'power655' || game === 'lotto535';
  const count = picks.length - Number(extra);
  const remaining = values.slice(0, count).map(Number);
  let hits = 0;
  for (const pick of picks.slice(0, count)) {
    const i = remaining.indexOf(Number(pick));
    if (i < 0) continue;
    remaining.splice(i, 1);
    hits++;
  }
  return {hits, count, bonus: extra ? Number(picks[count]) === Number(values[count]) : null};
}

// Only the publisher generates picks. Never regenerate missing entries when scoring.
export function prepare(game, next, ledger, now) {
  if (!next || !Number.isFinite(next.at) || next.at <= now + 60000) return [];
  const fast = game === 'keno' || game === 'bingo18';
  const rows = [];
  const first = Number(next.id);
  for (let i = 0; i < (fast ? 800 : 8); i++) {
    const id = String(first + i).padStart(next.id.length, '0');
    if (ledger[id]) continue;
    rows.push({id, picks: predict(game, id), earliest: next.at});
  }
  return rows;
}

export function certified(record, cutoff) {
  return !!record && /^[a-f0-9]{40}$/.test(record.commit) &&
    Number.isSafeInteger(record.published) && record.published > 0 &&
    record.published < record.earliest && record.published < cutoff;
}

export function scored(game, recent, ledger) {
  return recent.slice(0, 30).flatMap(draw => {
    const record = ledger[draw.id];
    // With date-only history, require publication before the start of that day.
    const cutoff = Date.parse(draw.date + 'T' + (draw.time || '00:00') + ':00+07:00');
    if (!certified(record, cutoff)) return [];
    return [{...draw, ...record, ...compare(game, record.picks, draw.values)}];
  });
}
