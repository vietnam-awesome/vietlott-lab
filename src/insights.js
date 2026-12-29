import {modes} from './analysis.js';

const inc = (counts, n) => {
  counts[n] = (counts[n] ?? 0) + 1;
};
const range = (draws, start, size) => [draws[start].id, draws[start + size - 1].id];

// Only compare disjoint periods of equal size. At the history boundary take the
// first and last halves, leaving out the middle record when the length is odd.
function comparison(draws, size, min, max, pick) {
  const n = Math.min(size, Math.floor(draws.length / 2));
  if (!n) return null;
  const split = size * 2 > draws.length;
  const a = split ? 0 : draws.length - 2 * n;
  const b = draws.length - n;
  const count = (start) => {
    const values = Array(max - min + 1).fill(0);
    for (let i = start; i < start + n; i++) for (const v of pick(draws[i].values)) values[Number(v) - min]++;
    return values;
  };
  const old = count(a),
    current = count(b);
  return {
    n,
    split,
    omitted: b - a - n,
    first: range(draws, a, n),
    last: range(draws, b, n),
    changes: current.map((count, i) => [old[i], count]),
  };
}

// One count for a pair per draw, even when a face or a three-digit code repeats.
// For domains with one result per draw, count directed transitions instead.
function summarize(name, draws, size, [, min, max, pick = (v) => v]) {
  const start = draws.length - size;
  const slotCount = pick(draws[start].values).length;
  const single = slotCount === 1;
  const isMax = name.startsWith('max');
  const width = max + 1;
  const pairs = new Uint32Array(width * width);
  const repeats = Array(slotCount + 1).fill(0);
  const even = Array(slotCount + 1).fill(0);
  const totals = {};
  const digits = isMax ? Array.from({length: 3}, () => Array(10).fill(0)) : null;
  const shapes = [0, 0, 0];
  let adjacent = 0,
    previous;
  for (let i = start; i < draws.length; i++) {
    const raw = pick(draws[i].values);
    const values = raw.map(Number);
    const unique = new Set(values);
    const ordered = [...unique].sort((a, b) => a - b);
    if (!single) {
      for (let j = 0; j < ordered.length; j++)
        for (let k = j + 1; k < ordered.length; k++) {
          pairs[ordered[j] * width + ordered[k]]++;
        }
    }
    if (i > start && Number(draws[i].id) === Number(draws[i - 1].id) + 1) {
      adjacent++;
      if (single) pairs[previous[0] * width + ordered[0]]++;
      inc(repeats, previous.filter((v) => unique.has(v)).length);
    }
    previous = ordered;
    if (isMax) {
      for (const code of raw) {
        for (let pos = 0; pos < 3; pos++) digits[pos][Number(code[pos])]++;
        shapes[3 - new Set(code).size]++;
      }
    } else {
      inc(even, values.filter((n) => n % 2 === 0).length);
      inc(
        totals,
        values.reduce((a, b) => a + b, 0),
      );
      if (name === 'bingo18') shapes[3 - new Set(draws[i].values).size]++;
    }
  }
  const ranked = [];
  for (let index = 0; index < pairs.length; index++) {
    if (pairs[index]) ranked.push(index);
  }
  ranked.sort((a, b) => pairs[b] - pairs[a] || a - b);
  const top = ranked.slice(0, 10).map((index) => [Math.floor(index / width), index % width, pairs[index]]);
  return {
    size,
    slotCount,
    top,
    adjacent,
    repeats,
    distinctPairs: ranked.length,
    compare: comparison(draws, size, min, max, pick),
    distribution: isMax ? {digits, shapes} : {even, totals, shapes: name === 'bingo18' ? shapes : undefined},
  };
}

export function insights(name, draws, windows) {
  return {
    latest: draws.at(-1).id,
    total: draws.length,
    series: modes[name].map((mode) => windows.map(({size}) => summarize(name, draws, size, mode))),
  };
}
