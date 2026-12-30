import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates, forecastFor, predict, prepare, scored} from '../src/eplus.mjs';
import {benchmark, expected} from '../src/benchmark.mjs';

const cases = {
  power655: [1, 2, 3, 4, 5, 6, 7],
  mega645: [1, 2, 3, 4, 5, 6],
  lotto535: [1, 2, 3, 4, 5, 2],
  bingo18: [1, 1, 4],
  keno: Array.from({length: 20}, (_, i) => i + 1),
  max3d: ['007', '901'],
  max3dpro: ['007', '901'],
};
function draws(values, n = 30) {
  return Array.from({length: n}, (_, i) => ({
    id: String(i + 1).padStart(5, '0'),
    values,
    date: '2025-12-25',
  }));
}

for (const [game, values] of Object.entries(cases)) {
  test('v5 · ' + game + ' has three distinct, ranked, reproducible sets with independent scores', () => {
    const history = draws(values).reverse();
    const top = candidates(game, '00031', history);
    assert.equal(top.length, 3);
    assert.deepEqual(candidates(game, '00031', history), top);
    assert.equal(new Set(top.map((row) => row.picks.join())).size, 3);
    for (const [i, {picks, score}] of top.entries()) {
      assert.ok(i === 0 || top[i - 1].score >= score);
      assert.equal(picks.length, game === 'keno' ? 10 : values.length);
      if (game.startsWith('max')) assert.ok(picks.every((v) => /^\d{3}$/.test(v)));
      if (game === 'bingo18') assert.ok(picks.every((n) => Number.isInteger(n) && n >= 1 && n <= 6));
      else if (game !== 'max3dpro') {
        const main = game === 'lotto535' ? picks.slice(0, -1) : picks;
        assert.equal(new Set(main).size, main.length);
      }
      if (game === 'lotto535') assert.equal(picks[5], 2);
      if (game === 'power655') assert.ok(picks[6] >= 1 && picks[6] <= 55);
    }
    const actual = draws(values, 31);
    const stats = benchmark(game, actual);
    assert.equal(stats.n, 1);
    assert.equal(stats.rows.v4.full, 1);
    assert.equal(stats.rows.v5.full, 1);
    assert.ok(Object.values(stats.rows).every((r) => r.count === stats.rows.v4.count));
    const altered = structuredClone(actual);
    altered[30].values = top[1].picks;
    if (game === 'keno')
      altered[30].values = [...top[1].picks, ...Array.from({length: 10}, (_, i) => i + 41)];
    const changed = benchmark(game, altered);
    assert.equal(changed.rows.v5.full, 0);
    assert.equal(changed.rows.second.full, 1);
    assert.deepEqual(candidates(game, '00031', history), top);
  });
}

test('the Bingo18 134 streak changes with exponential decay while v3 remains reproducible', () => {
  const history =
    '124 246 145 136 234 125 134 356 134 345 155 223 236 244 556 346 125 666 156 233 146 224 223 155 235 256 345 266 134 366'
      .split(' ')
      .map((s, i) => ({id: String(203397 - i).padStart(7, '0'), values: s.split('').map(Number)}));
  assert.deepEqual(predict('bingo18', '0203398', history, 'v3'), [1, 3, 4]);
  const top = candidates('bingo18', '0203398', history, 'v4');
  assert.deepEqual(
    top.map((row) => row.picks),
    [
      [1, 2, 4],
      [2, 4, 6],
      [1, 3, 4],
    ],
  );
  assert.equal(top[0].score, 1);
  assert.equal(top[2].occurrences, 3);
  assert.equal(top[2].last, '0203391');
  const other = draws([1, 2, 3]).reverse();
  other[0].values = [3, 3, 3];
  other[5].values = [3, 3, 3];
  assert.equal(candidates('bingo18', 31, other, 'v4').find((x) => x.leader === '333').score, 1.5);
});

test('backtest skips gaps, caps targets, and keeps the same 30 preceding observations for each model', () => {
  const history = draws(cases.mega645, 1040);
  const stats = benchmark('mega645', history);
  assert.equal(stats.n, 1000);
  assert.equal(stats.from, '00041');
  assert.equal(stats.to, '01040');
  assert.equal(stats.rows.v4.full, 1000);
  assert.equal(benchmark('mega645', history.slice(0, 30)).n, 0);
  const gap = history.slice(0, 64).filter((r) => r.id !== '00032');
  const partial = benchmark('mega645', gap);
  assert.equal(partial.n, 3);
  assert.equal(partial.skipped, 30);
  assert.equal(partial.rows.random.count, 18);
});

test('expected rates account for unordered dice with repeats, correct bonus pools and ordered triples', () => {
  assert.equal(expected('bingo18', [1, 2, 3]).full, 6 / 216);
  assert.equal(expected('bingo18', [1, 1, 2]).full, 3 / 216);
  assert.equal(expected('bingo18', [2, 2, 2]).full, 1 / 216);
  assert.equal(expected('power655', []).bonus, 1 / 55);
  assert.equal(expected('lotto535', []).bonus, 1 / 12);
  assert.equal(expected('keno', []).hits, 2.5);
  assert.equal(expected('max3d', ['012', '012']).full, 0);
  assert.equal(expected('max3dpro', []).full, 1 / 1000000);
});

test('published top 3 stay frozen, primary remains the only headline pick and legacy rows stay intact', () => {
  const game = 'bingo18',
    history = draws(cases[game]).reverse();
  const next = {id: '00031', at: 100000};
  const [record] = prepare(game, next, {}, 100, history);
  const book = JSON.parse(JSON.stringify({[record.id]: {...record, published: 101, commit: 'e'.repeat(40)}}));
  assert.equal(record.model, 'balanced-30-v5');
  assert.equal(record.top.length, 3);
  assert.deepEqual(record.alternatives.v3, predict(game, next.id, history, 'v3'));
  assert.deepEqual(record.alternatives.flat, predict(game, next.id, history, 'flat'));
  assert.deepEqual(record.picks, record.top[0].picks);
  const altered = draws([6, 6, 6]).reverse();
  assert.deepEqual(forecastFor(game, altered, book, next).top, record.top);
  assert.deepEqual(prepare(game, next, book, 102, altered), []);
  const [result] = scored(game, [{id: next.id, date: '2025-12-26', values: record.top[1].picks}], book);
  assert.ok(result.hits < result.count);
  const old = {...book[next.id], model: 'weighted-10-30-v3'};
  delete old.top;
  const legacy = forecastFor(game, altered, {[next.id]: old}, next);
  assert.deepEqual(legacy.picks, record.picks);
  assert.equal(legacy.top, undefined);
});
