import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readLive, mergeRecent, delayUntilCheck, vietnamTime, resultURL} from '../web/live.js';

const base = {
  schemaVersion: 2,
  sync: {state: 'ok'},
  runtt: 0,
  live_ky: '00001',
  live_date: '2024-01-02 18:00:00',
  next_ky: '00002',
  next_date: '2024-01-04 18:00:00',
  isSort: true,
};
const six = ['01', '02', '03', '04', '05', '06'];
const keno = Array.from({length: 20}, (_, i) => String(i + 1).padStart(2, '0'));
const codes = Object.fromEntries(
  [2, 4, 6, 8].map((size, i) => ['giai' + (i + 1), Array(size).fill('00' + i)]),
);
const examples = {
  power655: {kq: [...six, '07']},
  mega645: {kq: six},
  lotto535: {kq: [...six.slice(0, 5), '03']},
  keno: {lastResult: {ky: '0000001', date: base.live_date, kq: keno}},
  bingo18: {lastResult: {ky: '0000001', date: base.live_date, kq: ['6', '1', '6']}},
  max3d: {kq: codes},
  max3dpro: {kq: codes},
};
test('all seven live formats preserve domains, repeated faces and padded codes', () => {
  const converted = Object.entries(examples).map(
    ([game, fields]) => readLive(game, {...base, ...fields}).recent[0].values,
  );
  assert.deepEqual(
    converted.map((a) => a.length),
    [7, 6, 6, 20, 3, 20, 20],
  );
  assert.deepEqual(converted[2], [1, 2, 3, 4, 5, 3]);
  assert.deepEqual(converted[4], [1, 6, 6]);
  assert.equal(converted[6][0], '000');
  assert.throws(() => resultURL('../other'));
});
test('a draw in progress cannot leak partial values or provisional payouts', () => {
  assert.deepEqual(readLive('power655', {...base, runtt: 1, kq: ['01']}), {drawing: true});
  assert.throws(() => readLive('power655', {...base, kq: six}));
  assert.throws(() => readLive('mega645', {...base, kq: six, sync: {state: 'wait'}}));
  assert.throws(() => readLive('mega645', {...base, kq: six}, vietnamTime(base.live_date) - 1));
  const data = readLive('mega645', {
    ...base,
    kq: six,
    gtks: 100,
    slgj: 1,
    next_gtks1: 1000,
    gt: [20, 15, 10],
    slg: [2, 1, 0],
  });
  assert.equal(data.payout.gross_vnd, 155);
});
test('timestamps use GMT+7, polling follows the draw and rejects impossible dates', () => {
  const now = Date.parse('2024-01-02T11:00:00Z');
  assert.equal(vietnamTime(base.live_date), now);
  assert.ok(Number.isNaN(vietnamTime('2024-02-31 18:00:00')));
  const result = readLive('mega645', {...base, kq: six}, now);
  assert.equal(delayUntilCheck('mega645', result, now), 300000);
  assert.equal(delayUntilCheck('keno', result, now), 30000);
  assert.equal(delayUntilCheck('bingo18', result, result.next.at - 5000), 6500);
  assert.equal(delayUntilCheck('mega645', result, result.next.at), 15000);
  assert.equal(delayUntilCheck('max3d', {drawing: true}), 15000);
  assert.equal(readLive('mega645', {...base, kq: six, next_ky: '00004'}).next, null);
});
test('the same draw is counted once and damaged or older feeds never replace results', () => {
  const d = {id: '00001', date: '2024-01-02', values: [1, 2, 3, 4, 5, 6]};
  const newer = {...d, id: '00002', date: '2024-01-04'};
  assert.deepEqual(mergeRecent([d], [newer, d]), [newer, d]);
  assert.throws(() => mergeRecent([newer], [d]), /Outdated/);
  assert.throws(() => mergeRecent([d], [{...d, values: [1, 2, 3]}]), /Conflicting/);
  assert.throws(() => mergeRecent([d], [{...newer, date: '2024-01-01'}]), /Invalid sequence/);
  const repeated = {ky: base.live_ky, date: base.live_date, kq: six};
  assert.equal(readLive('lotto535', {...base, kq: six, recent: [repeated]}).recent.length, 1);
  assert.throws(
    () => readLive('lotto535', {...base, kq: [1, 2, 3, 4, 5, 1], recent: [repeated]}),
    /Inconsistent/,
  );
});
