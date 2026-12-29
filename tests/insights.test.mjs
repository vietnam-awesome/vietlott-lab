import {test} from 'node:test';
import assert from 'node:assert/strict';
import {insights} from '../src/insights.js';
import {analyze} from '../src/analysis.js';

const sum = (values) => values.reduce((a, b) => a + b, 0);
const row = (n, values) => ({id: String(n).padStart(5, '0'), date: '2025-10-03', day: 1, values});
const read = (game, draws, size = draws.length) => insights(game, draws, [{size}]).series.map((s) => s[0]);

test('compare two disjoint equal windows and skip only the central record for odd halves', () => {
  const draws = [1, 3, 2, 3, 3].map((v, i) => row(i + 1, [v, 5, 6, 7, 8, 9]));
  const [short] = read('mega645', draws, 2);
  assert.equal(short.compare.n, 2);
  assert.deepEqual(short.compare.first, ['00002', '00003']);
  assert.deepEqual(short.compare.last, ['00004', '00005']);
  assert.deepEqual(short.compare.changes[2], [1, 2]);
  const [all] = read('mega645', draws);
  assert.equal(all.compare.omitted, 1);
  assert.deepEqual(all.compare.first, ['00001', '00002']);
  assert.deepEqual(all.compare.changes[1], [0, 0]);
  assert.equal(read('mega645', draws.slice(0, 1))[0].compare, null);
});

test('Power bonus is optional in all distributions and pair ordering is deterministic', () => {
  const draws = [row(1, [2, 3, 4, 5, 6, 7, 1]), row(2, [2, 8, 9, 10, 11, 12, 1])];
  const [main, extra] = read('power655', draws);
  assert.deepEqual(main.top[0], [2, 3, 1]);
  assert.deepEqual(extra.top[0], [1, 2, 2]);
  assert.equal(main.repeats[1], 1);
  assert.equal(extra.repeats[2], 1);
  assert.equal(main.distribution.totals[27], 1);
  assert.equal(extra.distribution.totals[28], 1);
  assert.equal(main.distribution.even[3], 1);
  assert.equal(extra.distribution.even[4], 1);
});

test('a single-result group uses ordered transitions only between consecutive IDs', () => {
  const draws = [2, 3, 2, 2].map((n, i) => row([1, 2, 4, 5][i], [1, 2, 3, 4, 5, n]));
  const [main, special] = read('lotto535', draws);
  assert.deepEqual(main.top[0], [1, 2, 4]);
  assert.deepEqual(special.top, [
    [2, 2, 1],
    [2, 3, 1],
  ]);
  assert.equal(special.adjacent, 2);
  assert.deepEqual(special.repeats, [1, 1]);
  assert.deepEqual(special.distribution.even, [1, 3]);
});

test('Bingo18 counts duplicate faces in trends, but a distinct pair at most once per draw', () => {
  const [total, faces] = read('bingo18', [
    row(1, [2, 2, 6]),
    row(2, [2, 6, 6]),
    row(3, [1, 1, 1]),
    row(4, [1, 2, 3]),
  ]);
  assert.deepEqual(faces.top[0], [2, 6, 2]);
  assert.equal(faces.distinctPairs, 4);
  assert.deepEqual(faces.compare.changes[1], [3, 1]);
  assert.deepEqual(total.top, [
    [3, 6, 1],
    [10, 14, 1],
    [14, 3, 1],
  ]);
  assert.deepEqual(total.distribution.shapes, [1, 2, 1]);
  assert.deepEqual(faces.distribution.totals, total.distribution.totals);
  assert.equal(faces.repeats[2], 1);
});

test('Max counts zeros by position and respects the selected prize group', () => {
  const [pair, all] = read('max3dpro', [row(1, ['001', '222', '093', '001'])]);
  assert.deepEqual(pair.top, [[1, 222, 1]]);
  assert.deepEqual(pair.distribution.shapes, [0, 1, 1]);
  assert.deepEqual(all.distribution.shapes, [1, 2, 1]);
  assert.equal(all.distribution.digits[0][0], 3);
  assert.equal(all.distribution.digits[1][0], 2);
  assert.equal(all.distribution.digits[2][1], 2);
  assert.deepEqual(all.distribution.digits.map(sum), [4, 4, 4]);
});

test('Keno respects the window boundary and ignores gaps when measuring overlap', () => {
  const numbers = Array.from({length: 20}, (_, i) => i + 1);
  const draws = [1, 2, 5, 6].map((i) => row(i, numbers));
  const [info] = read('keno', draws, 3);
  assert.equal(info.adjacent, 1);
  assert.equal(info.repeats[20], 1);
  assert.equal(info.distinctPairs, 190);
  assert.equal(info.distribution.even[10], 3);
  assert.equal(info.distribution.totals[210], 3);
});

test('frequency comparison agrees with the matrix for every comparable window', () => {
  const draws = Array.from({length: 1001}, (_, i) => row(i + 1, [1, 2, 3, 4, 5, 6 + (i % 30), 50]));
  const data = analyze('power655', draws);
  const result = insights('power655', draws, data.windows);
  for (const [mode, windows] of result.series.entries())
    for (const [index, w] of windows.entries()) {
      if (!w.compare.split)
        assert.deepEqual(
          w.compare.changes.map(([, current]) => current),
          data.series[mode].rows.map((r) => r.counts[index]),
        );
      assert.equal(sum(w.repeats), w.size - 1);
      assert.equal(sum(w.distribution.even), w.size);
      assert.equal(sum(Object.values(w.distribution.totals)), w.size);
    }
});
