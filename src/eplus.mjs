import {bingo} from './game-rules.js';
// ePlus v3. Input is a snapshot of completed draws, newest first.
export function predict(game, id, history) {
  const draws = history.slice(0, 30);
  if (draws.length !== 30 || draws.some((d, i) => !(Number(d.id) < Number(i ? draws[i-1].id : id))))
    throw Error('Expected 30 earlier draws in descending order');

  const max = game.startsWith('max');
  const count = max ? 2 : game === 'bingo18' ? 3 : game === 'keno' ? 10 : game === 'lotto535' ? 5 : 6;
  const size = max ? 1000 : {power655:55, mega645:45, lotto535:35, bingo18:6, keno:80}[game];
  function rank(limit, select) {
    const points = Array(limit + 1).fill(0);
    const last = Array(limit + 1).fill(Infinity);
    for (const [i, draw] of draws.entries()) {
      for (const value of select(draw.values)) {
        const n = Number(value);
        // 150 * (0.6 * F10/10 + 0.4 * F30/30)
        points[n] += i < 10 ? 11 : 2;
        last[n] = Math.min(last[n], i);
      }
    }
    return Array.from({length:limit}, (_, i) => max ? i : i + 1)
      .sort((a,b) => points[b] - points[a] || last[a] - last[b] || a - b);
  }
  if (game === 'bingo18') {
    // Rank complete unordered triples, preserving repeated faces.
    const code = rank(666, values => [Number([...values].sort().join(''))])[0];
    return String(code).split('').map(Number);
  }
  if (game === 'max3dpro')
    return [0,1].map(i => String(rank(1000, values => [values[i]])[0]).padStart(3,'0'));
  const picks = rank(size, values => game === 'keno' ? values : values.slice(0, count)).slice(0, count).sort((a,b) => a - b);
  if (max) return picks.map(n => String(n).padStart(3, '0'));
  if (game === 'power655' || game === 'lotto535') {
    const bonus = rank(game === 'power655' ? 55 : 12, values => [values[count]]);
    picks.push(bonus.find(n => game === 'lotto535' || !picks.includes(n)));
  }
  return picks;
}

export function compare(game, picks, values) {
  const extra = game === 'power655' || game === 'lotto535';
  const count = picks.length - Number(extra);
  if (game === 'max3dpro') {
    const hits = picks.filter((pick,i) => pick === values[i]).length;
    return {hits, count, bonus:null, reversed:hits === 0 && picks[0] === values[1] && picks[1] === values[0]};
  }
  const remaining = values.slice(0, game === 'keno' ? 20 : count).map(Number);
  let hits = 0;
  for (const pick of picks.slice(0, count)) {
    const i = remaining.indexOf(Number(pick));
    if (i < 0) continue;
    remaining.splice(i, 1);
    hits++;
  }
  if (game === 'bingo18') {
    const guess = bingo(picks);
    const actual = bingo(values);
    return {hits, count, bonus:null, sameTotal:guess.total === actual.total, sameGroup:guess.group === actual.group};
  }
  if (game === 'power655')
    return {hits, count, bonus:picks[6] === values[6], jackpot2:hits === 5 && picks.slice(0,6).includes(values[6])};
  return {hits, count, bonus: extra ? Number(picks[count]) === Number(values[count]) : null};
}

// The last observed triple explains the display only. It cannot score a future draw.
export function bingoOverlap(picks, latest) {
  const {hits, sameTotal} = compare('bingo18', picks, latest.values);
  if (hits === 3) return 'Cùng bộ ba với kết quả #' + latest.id + '.';
  if (sameTotal) return 'Khác bộ ba với kỳ #' + latest.id + ', cùng tổng ' + bingo(picks).total + '.';
  return null;
}

function matchesTarget(record, id) {
  // Older ledgers may omit the redundant id. The ledger key still identifies the draw.
  return record && (record.id == null || record.id === id) &&
    /^\d+$/.test(record.through) && Number(record.through) < Number(id);
}

// Display can use a provisional calculation. Scoring only reads the published ledger.
export function forecastFor(game, recent, ledger = {}, next) {
  const through = recent[0].id;
  const id = String(Number(through) + 1).padStart(through.length, '0');
  const schedule = next?.id === id ? next : null;
  const record = ledger[id];
  const fast = game === 'keno' || game === 'bingo18';
  if (matchesTarget(record, id) && (!fast || record.through === through) &&
      certified(record, schedule?.at ?? Infinity))
    return {id, schedule, record, picks: record.picks, through: record.through};
  if (recent.length < 30) return null;
  return {id, schedule, through, picks: predict(game, id, recent)};
}

export function prepare(game, next, ledger, now, history) {
  if (!next || !Number.isFinite(next.at) || next.at <= now + 60000) return [];
  const rows = [];
  const picks = predict(game, next.id, history);
  const first = Number(next.id);
  for (let i = 0; i < (game === 'lotto535' ? 2 : 1); i++) {
    const id = String(first + i).padStart(next.id.length, '0');
    if (ledger[id]) continue;
    rows.push({id, picks, earliest: next.at, model: 'weighted-10-30-v3', through: history[0].id});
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
    if (!matchesTarget(record, draw.id) || !certified(record, cutoff)) return [];
    return [{...record, ...draw, ...compare(game, record.picks, draw.values)}];
  });
}
