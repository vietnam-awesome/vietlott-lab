import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalize, combine, archive, media, secondary} from '../src/products.js';
import {analyze} from '../src/analysis.js';
import {readHistory, statistics} from '../statistics.mjs';

const date = '2026-12-01';
const lotto = (values, source = 'vn') => normalize('lotto535', '00001', date, values, source);

test('Lotto keeps the independent 1–12 result, even when repeated', () => {
  const d = lotto([3, 2, 1, 35, 27, 3]);
  assert.deepEqual(d.values, [1, 2, 3, 27, 35, 3]);
  const {series} = analyze('lotto535', [d]);
  assert.deepEqual(
    series.map((s) => s.rows[2].counts),
    [[1], [1]],
  );
  assert.throws(() => lotto([1, 2, 3, 4, 5, 13]));
  assert.throws(() => lotto([1, 1, 3, 4, 5, 12]));
});

test('Keno validates its 20 distinct numbers and retains holes in the archive', () => {
  const values = Array.from({length: 20}, (_, i) => 80 - i);
  const draw = (id) => normalize('keno', id, date, values, 'vn');
  const ref = secondary('keno', JSON.stringify({date, id: '#0000001', result: values}));
  const result = combine('keno', [], ref, [draw('0000001'), draw('0000003')]);
  assert.equal(result[0].source, 'both');
  assert.equal(analyze('keno', result).missing, 1);
  values[2] = 80;
  assert.throws(() => draw('0000003'));
  values[2] = 81;
  assert.throws(() => draw('0000003'));
});

test('Bingo18 distinguishes rolls from sums, including a triple and same-day gaps', () => {
  const a = archive(
    'bingo18',
    '<table><tr><th>#0000001</th><td>01.12.202616h:59</td><td>' +
      '<span class="bgs-ball">6</span>'.repeat(3) +
      '</td></tr></table>',
  );
  const b = normalize('bingo18', '0000002', date, [2, 4, 1], 'vn');
  const [sums, faces] = analyze('bingo18', [...a, b]).series;
  assert.equal(sums.rows.at(-1).counts[0], 1);
  assert.deepEqual(faces.rows[5], {number: 6, counts: [3], date, days: 0, skipped: 1});
  assert.equal(faces.rows[4].days, null);
});

test('Max 3D preserves codes and tiers, distinguishes partial confirmation and rejects disagreement', () => {
  const codes = Array.from({length: 20}, (_, i) => String(i).padStart(3, '0'));
  const base = normalize('max3d', '00001', date, codes, 'ref');
  const pair = normalize('max3d', '00001', date, codes.slice(0, 2), 'pair');
  const [result] = combine('max3d', [], [base], [pair]);
  assert.equal(result.source, 'ref+pair');
  assert.equal(result.values[0], '000');
  assert.deepEqual(
    analyze('max3d', [base]).series.map((s) => s.rows[2].counts[0]),
    [0, 1],
  );
  assert.throws(() => combine('max3d', [], [base], [{...pair, values: ['001', '000']}]), /conflict/);
  assert.throws(() => normalize('max3dpro', '00001', date, codes.map(Number), 'vn'));
  assert.throws(
    () =>
      media(
        'max3d',
        JSON.stringify({
          runtt: 0,
          sync: {state: 'ok'},
          schemaVersion: 2,
          live_ky: '00001',
          live_date: date + ' 12:00:00',
          kq: {giai1: codes},
        }),
      ),
    /tier/,
  );
});

test('incomplete feeds and source conflicts cannot override a saved draw', () => {
  assert.throws(() => media('lotto535', '{"schemaVersion":2,"runtt":1,"sync":{"state":"ok"}}'));
  const a = lotto([1, 2, 3, 4, 5, 2], 'ref');
  const b = lotto([1, 2, 3, 4, 5, 3]);
  assert.throws(() => combine('lotto535', [a], [], [b]), /conflict/);
  assert.equal(combine('lotto535', [a], [], [{...a, source: 'vn'}])[0].source, 'both');
});

test('all Power and Mega dashboard windows reproduce the original calculations', async () => {
  const report = JSON.parse(await readFile('data/report.json', 'utf8'));
  for (const [name, game] of Object.entries(report)) {
    const draws = readHistory(await readFile('data/' + name + '.csv', 'utf8'), game);
    const {series, windows} = analyze(
      name,
      draws.map((d) => ({...d, values: d.bonus ? [...d.main, d.bonus] : d.main})),
    );
    for (const [i, s] of series.entries())
      for (const [j, w] of windows.entries()) {
        assert.deepEqual(
          s.rows.map(({counts, ...r}) => ({...r, count: counts[j]})),
          statistics(draws, game.pool, w.size, !!i),
        );
      }
  }
});
