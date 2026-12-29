import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readHistory, statistics, gapBand, rank} from '../statistics.mjs';

const load = file => readFileSync(new URL('../data/' + file, import.meta.url), 'utf8');
const report = JSON.parse(load('report.json'));

for (const [key, game] of Object.entries(report)) {
  const csv = load(key + '.csv');
  const draws = readHistory(csv, game);

  test(key + ' matches all published main-number frequency windows', () => {
    for (const {size, counts} of game.windows) {
      const rows = statistics(draws, game.pool, size);
      assert.deepEqual(rows.map(r => r.count), counts);
      assert.deepEqual(rows.filter(r => r.days === 0).map(r => r.number), game.main);
      assert.equal(rows.filter(r => r.skipped === 0).length, 6);
    }
  });

  test(key + ' rejects stale, incomplete or corrupted data', () => {
    assert.throws(() => readHistory(csv, {...game, end: '2000-01-01'}));
    assert.throws(() => readHistory(csv.replace('00001,', '00003,'), game));
    assert.throws(() => readHistory(csv.replace(/,\d+,\d+,/, ',2,2,'), game));
    assert.throws(() => statistics(draws, game.pool, 0));
  });
}

test('Power 01442: main numbers and optional bonus give distinct last-seen dates', () => {
  const snapshot = load('power655.csv').trim().split('\n').slice(0, 1443).join('\n');
  const draws = readHistory(snapshot, {latest: '01442', end: '2026-12-26', pool: 55,
    main: [7, 20, 21, 44, 45, 51], bonus: 46});
  const main = statistics(draws, 55, 100);
  assert.deepEqual(main[31], {number: 32, date: '2026-09-15', days: 102, skipped: 44, count: 8});
  assert.equal(main[17].count, 17);
  const all = statistics(draws, 55, 100, true);
  assert.equal(all[31].days, 30);
  assert.equal(all[45].days, 0);
  assert.equal(all.reduce((sum, r) => sum + r.count, 0), 700);
  assert.deepEqual(rank(all, 'days').slice(0, 10).map(r => r.number),
    [22, 31, 26, 1, 33, 35, 48, 47, 36, 32]);
});

test('calendar gaps include leap days, even outside the frequency window', () => {
  const rows = readHistory([
    'id,date,n1,n2,n3,n4,n5,n6,bonus',
    '00001,2024-02-28,1,2,3,4,5,6,',
    '00002,2024-03-01,2,3,4,5,6,7,'
  ].join('\r\n'), {latest: '00002', pool: 45, end: '2024-03-01', main: [2,3,4,5,6,7], bonus: null});
  const values = statistics(rows, 45, 1);
  assert.deepEqual(values[0], {number: 1, date: '2024-02-28', days: 2, skipped: 1, count: 0});
  assert.equal(values[7].days, null);
  assert.equal(rank(values, 'days').at(-1).number, 45);
  assert.equal(rank(values, 'count')[0].number, 2);
  assert.equal(values[0].number, 1);
});

test('inclusive gap bands', () => {
  assert.deepEqual([0,1,14,15,29,30,null].map(gapBand),
    ['now','short','short','medium','medium','long','unknown']);
});
