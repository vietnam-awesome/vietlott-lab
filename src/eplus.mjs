import {bingo} from './game-rules.js';

export const model = 'balanced-30-v5';
const weights = {
  v5: [0.25, ...Array(29).fill(1)],
  v4: Array.from({length: 30}, (_, age) => 2 ** (-age / 5)),
  v3: Array.from({length: 30}, (_, age) => (age < 10 ? 11 : 2)),
  flat: Array(30).fill(1),
};
const triples = [];
for (let a = 1; a <= 6; a++)
  for (let b = a; b <= 6; b++) for (let c = b; c <= 6; c++) triples.push(100 * a + 10 * b + c);
const pad3 = (n) => String(n).padStart(3, '0');
const byNumber = (a, b) => a - b;

function ranking(draws, weight, domain, select, seed) {
  const counts = new Map();
  draws.forEach((draw, age) => {
    for (const value of select(draw.values)) {
      const n = Number(value);
      if (!counts.has(n)) counts.set(n, {n, score: 0, age, count: 0});
      const entry = counts.get(n);
      entry.score += weight[age];
      entry.count++;
    }
  });
  // Only unseen values needed as tie-breakers are materialized (especially Max 3D).
  if (weight === weights.v5) {
    // Sparse triples share evidence via hundreds, tens and units. Never
    // translate digit frequencies into fictitious whole-triple occurrences.
    if (domain === pools[1000]) {
      const digits = Array.from({length: 3}, () => Array(10).fill(0));
      for (const {n, score} of counts.values())
        for (const [i, digit] of [...pad3(n)].entries()) digits[i][digit] += score;
      for (const n of domain) {
        const item = counts.get(n) ?? {n, score: 0, age: null, count: 0};
        const [a, b, c] = pad3(n);
        item.score += (digits[0][a] + digits[1][b] + digits[2][c]) / 3;
        counts.set(n, item);
      }
    }
    // Rotate exact ties deterministically by target, independently of recency.
    const tie = (n) => Math.imul(n ^ seed, 0x9e3779b1) >>> 0;
    for (const n of domain) {
      if (counts.size >= 12) break;
      if (!counts.has(n)) counts.set(n, {n, score: 0, age: null, count: 0});
    }
    return [...counts.values()].sort((a, b) => b.score - a.score || tie(a.n) - tie(b.n));
  }
  const entries = [...counts.values()].sort((a, b) => b.score - a.score || a.age - b.age || a.n - b.n);
  if (entries.length < 12) {
    for (const n of domain) {
      if (!counts.has(n)) entries.push({n, score: 0, age: null, count: 0});
      if (entries.length >= 12) break;
    }
  }
  return entries;
}

const pools = Object.fromEntries(
  [12, 35, 45, 55, 80, 1000].map((size) => [
    size,
    Array.from({length: size}, (_, i) => (size === 1000 ? i : i + 1)),
  ]),
);

// With additive scores, the next two best sets can only replace the last
// or penultimate member with one of the first two unselected values.
function alternatives(ranked, count) {
  const first = ranked.slice(0, count);
  const swap = (index, n) => first.with(index, ranked[n]);
  return [first, swap(-1, count), swap(-1, count + 1), swap(-2, count)];
}

export function candidates(game, id, history, method = 'v5') {
  const draws = history.slice(0, 30);
  if (draws.length !== 30 || draws.some((d, i) => !(Number(d.id) < Number(i ? draws[i - 1].id : id))))
    throw Error('Expected 30 earlier draws in descending order');
  const rank = (size, select) => ranking(draws, weights[method], pools[size], select, Number(id));
  const max = game.startsWith('max');
  const count = max ? 2 : game === 'keno' ? 10 : game === 'lotto535' ? 5 : 6;
  const size = max ? 1000 : {power655: 55, mega645: 45, lotto535: 35, keno: 80}[game];
  let groups;
  if (game === 'bingo18') {
    const ranked = ranking(draws, weights[method], triples, (v) => [Number([...v].sort().join(''))], Number(id));
    groups = ranked.slice(0, 3).map((item) => [item]);
  } else if (game === 'max3dpro') {
    const [left, right] = [0, 1].map((i) => rank(1000, (v) => [v[i]]).slice(0, 3));
    groups = left.flatMap((a) => right.map((b) => [a, b]));
  } else {
    const ranked = rank(size, (v) => (game === 'keno' ? v : v.slice(0, count)));
    groups = alternatives(ranked, count);
  }
  const extra = game === 'power655' || game === 'lotto535';
  const bonus = extra && rank(game === 'power655' ? 55 : 12, (v) => [v[count]]);
  return groups
    .map((group) => {
      const values = group.map((x) => x.n);
      if (game !== 'max3dpro') values.sort(byNumber);
      const picks = max
        ? values.map(pad3)
        : game === 'bingo18'
          ? String(values[0]).split('').map(Number)
          : values;
      if (bonus) picks.push(bonus.find((x) => game === 'lotto535' || !values.includes(x.n)).n);
      // Explain the value that distinguishes a runner-up from the first set.
      const best =
        group.find((x, i) => (game === 'max3dpro' ? x !== groups[0][i] : !groups[0].includes(x))) ??
        group.reduce((a, b) => (a.score >= b.score ? a : b));
      return {
        picks,
        score: group.reduce((sum, x) => sum + x.score, 0),
        leader: max ? pad3(best.n) : String(best.n),
        position: game === 'max3dpro' ? group.indexOf(best) + 1 : null,
        occurrences: best.count,
        last: best.age == null ? null : draws[best.age].id,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

export function predict(game, id, history, method = 'v5') {
  return candidates(game, id, history, method)[0].picks;
}

function projection(game, id, history) {
  const top = candidates(game, id, history);
  return {
    model,
    picks: top[0].picks,
    top,
    through: history[0].id,
    alternatives: {v3: predict(game, id, history, 'v3'), flat: predict(game, id, history, 'flat')},
  };
}

export function compare(game, picks, values) {
  const extra = game === 'power655' || game === 'lotto535';
  const count = picks.length - Number(extra);
  if (game === 'max3dpro') {
    const hits = picks.filter((pick, i) => pick === values[i]).length;
    return {
      hits,
      count,
      bonus: null,
      reversed: hits === 0 && picks[0] === values[1] && picks[1] === values[0],
    };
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
    return {
      hits,
      count,
      bonus: null,
      sameTotal: guess.total === actual.total,
      sameGroup: guess.group === actual.group,
    };
  }
  if (game === 'power655')
    return {
      hits,
      count,
      bonus: picks[6] === values[6],
      jackpot2: hits === 5 && picks.slice(0, 6).includes(values[6]),
    };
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
  return (
    record &&
    (record.id == null || record.id === id) &&
    /^\d+$/.test(record.through) &&
    Number(record.through) < Number(id)
  );
}

// Display can use a provisional calculation. Scoring only reads the published ledger.
export function forecastFor(game, recent, ledger = {}, next) {
  const through = recent[0].id;
  const id = String(Number(through) + 1).padStart(through.length, '0');
  const schedule = next?.id === id ? next : null;
  const record = ledger[id];
  const fast = game === 'keno' || game === 'bingo18';
  if (
    matchesTarget(record, id) &&
    (!fast || record.through === through) &&
    certified(record, schedule?.at ?? Infinity)
  )
    return {
      id,
      schedule,
      record,
      picks: record.picks,
      through: record.through,
      model: record.model,
      top: record.top,
      alternatives: record.alternatives,
    };
  if (recent.length < 30) return null;
  return {id, schedule, ...projection(game, id, recent)};
}

export function prepare(game, next, ledger, now, history) {
  if (!next || !Number.isFinite(next.at) || next.at <= now + 60000) return [];
  const rows = [];
  const first = Number(next.id);
  for (let i = 0; i < (game === 'lotto535' ? 2 : 1); i++) {
    const id = String(first + i).padStart(next.id.length, '0');
    if (ledger[id]) continue;
    rows.push({id, earliest: next.at, ...projection(game, id, history)});
  }
  return rows;
}

export function certified(record, cutoff) {
  return (
    !!record &&
    /^[a-f0-9]{40}$/.test(record.commit) &&
    Number.isSafeInteger(record.published) &&
    record.published > 0 &&
    record.published < record.earliest &&
    record.published < cutoff
  );
}

export function scored(game, recent, ledger) {
  return recent.slice(0, 30).flatMap((draw) => {
    const record = ledger[draw.id];
    // With date-only history, require publication before the start of that day.
    const cutoff = Date.parse(draw.date + 'T' + (draw.time || '00:00') + ':00+07:00');
    if (!matchesTarget(record, draw.id) || !certified(record, cutoff)) return [];
    return [{...record, ...draw, ...compare(game, record.picks, draw.values)}];
  });
}
