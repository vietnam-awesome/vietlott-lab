import {candidates, compare, predict} from './eplus.mjs';

function result(game, picks, values) {
  const {hits, count, bonus, sameTotal, sameGroup} = compare(game, picks, values);
  return {
    hits,
    count,
    full: Number(hits === count && bonus !== false),
    bonus: Number(bonus),
    sum: Number(!!sameTotal),
    group: Number(!!sameGroup),
  };
}
function empty() {
  return {hits: 0, count: 0, full: 0, bonus: 0, sum: 0, group: 0};
}
function add(to, from) {
  for (const key of Object.keys(to)) to[key] += from[key];
}

// Exact expectation avoids sampling noise. For Bingo18 every ordered roll has
// equal weight, even though order is ignored when scoring.
const dice = new Map();
function randomDice(values) {
  const key = [...values].sort().join('');
  if (!dice.has(key)) {
    const row = empty();
    for (let i = 0; i < 216; i++) {
      const roll = [1 + (i % 6), 1 + (Math.floor(i / 6) % 6), 1 + Math.floor(i / 36)];
      add(row, result('bingo18', roll, values));
    }
    for (const key of Object.keys(row)) row[key] /= 216;
    dice.set(key, row);
  }
  return dice.get(key);
}

export function expected(game, values) {
  if (game === 'bingo18') return randomDice(values);
  // Uniform ordered Max 3D Pro pair, independent positions. Standard Max
  // chooses two distinct triples and scores them in either order.
  if (game === 'max3dpro') return {...empty(), count: 2, hits: 2 / 1000, full: 1 / 1000000};
  const [size, count, drawn, bonus] = {
    power655: [55, 6, 6, 1 / 55],
    mega645: [45, 6, 6, 0],
    lotto535: [35, 5, 5, 1 / 12],
    keno: [80, 10, 20, 0],
    max3d: [1000, 2, new Set(values.slice(0, 2)).size, 0],
  }[game];
  let full = 1;
  for (let i = 0; i < count; i++) full *= (drawn - i) / (size - i);
  // Conditional on all six main numbers matching, 49 Power bonuses remain.
  if (bonus) full *= game === 'power655' ? 1 / 49 : 1 / 12;
  return {...empty(), hits: (count * drawn) / size, count, full, bonus};
}

// Draws are oldest first. Do not fill gaps or select the best prediction after
// seeing a result. Each row uses the same targets and one set per target.
export function benchmark(game, draws, limit = 1000) {
  const rows = Object.fromEntries(
    ['v5', 'second', 'third', 'v4', 'v3', 'flat', 'random'].map((key) => [key, empty()]),
  );
  const overlap = Object.fromEntries(
    Object.keys(rows).filter(key => key !== 'random').map(key => [key, {hits: 0, full: 0, bonus: 0}]),
  );
  let n = 0,
    skipped = 0,
    from,
    to;
  for (let i = draws.length - 1; i >= 30 && n < limit; i--) {
    const target = draws[i];
    const history = draws.slice(i - 30, i).reverse();
    if (history.some((d, age) => Number(d.id) !== Number(target.id) - age - 1)) {
      skipped++;
      continue;
    }
    const [first, second, third] = candidates(game, target.id, history);
    const models = {
      v5: first.picks,
      v4: predict(game, target.id, history, 'v4'),
      second: second.picks,
      third: third.picks,
      v3: predict(game, target.id, history, 'v3'),
      flat: predict(game, target.id, history, 'flat'),
    };
    for (const [key, picks] of Object.entries(models)) {
      add(rows[key], result(game, picks, target.values));
      const prev = compare(game, picks, history[0].values);
      overlap[key].hits += prev.hits;
      overlap[key].full += Number(prev.hits === prev.count);
      overlap[key].bonus += Number(prev.bonus);
    }
    add(rows.random, expected(game, target.values));
    from = target.id;
    to ??= target.id;
    n++;
  }
  return {n, from, to, skipped, rows, overlap};
}
