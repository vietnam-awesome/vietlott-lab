import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  pendingDraw,
  readLive,
  mergeRecent,
  delayUntilCheck,
  retryDelay,
  vietnamTime,
  resultURL,
} from '../web/live.js';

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
  assert.equal(delayUntilCheck('mega645', result, now), 1800000);
  assert.equal(delayUntilCheck('keno', result, now), 1800000);
  assert.equal(delayUntilCheck('bingo18', result, result.next.at - 5000), 5000);
  assert.equal(delayUntilCheck('mega645', result, result.next.at), 10000);
  assert.equal(delayUntilCheck('max3d', {drawing: true}), 10000);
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

test('smart refresh waits until the scheduled instant, even near midnight or after an error', () => {
  const now = vietnamTime('2026-12-31 23:56:00');
  const next = {at: vietnamTime('2027-01-01 00:01:00')};
  assert.equal(delayUntilCheck('keno', {next}, now), 300_000);
  assert.equal(delayUntilCheck('power655', {next}, next.at - 200), 200);
  assert.equal(retryDelay('power655', {next}, 3, next.at - 500), 500);
  assert.equal(retryDelay('keno', null, 1, now), 5000);
  assert.equal(retryDelay('keno', null, 6, now), 60000);
  assert.equal(delayUntilCheck('keno', {next: null}, now), 30000);
  assert.equal(delayUntilCheck('mega645', {}, now), 300000);
});
test('late results and a prolonged draw back off instead of looping at full speed', () => {
  const start = Date.parse('2026-12-29T11:00:00Z');
  for (const feed of [{drawing: true}, {next: {at: start}}]) {
    assert.equal(delayUntilCheck('keno', feed, start, start), 5000);
    assert.equal(delayUntilCheck('mega645', feed, start + 60000, start), 10000);
    assert.equal(delayUntilCheck('keno', feed, start + 120000, start), 30000);
    assert.equal(delayUntilCheck('power655', feed, start + 600000, start), 60000);
  }
});
test('a waiting result is not an outage even when the feed advertises another draw', () => {
  const pending = readLive('bingo18', {
    schemaVersion: 2,
    runtt: 0,
    sync: {state: 'waiting', ky: '0203347'},
    next_ky: '0203348',
    next_date: '2026-12-29 19:36:00',
    lastResult: {ky: '0203346', date: '2026-12-29 19:29:00', kq: ['4', '6', '2']},
  });
  assert.deepEqual(pending, {drawing: true, waiting: '0203347'});
  assert.equal(delayUntilCheck('bingo18', pending), 5000);
});

test('all games hold the due draw across reschedules until the verified ID advances', () => {
  const due = vietnamTime('2026-12-29 20:42:00');
  for (const game of Object.keys(examples)) {
    const fast = ['bingo18', 'keno'].includes(game);
    const prior = fast ? '0203358' : '01443';
    const expected = fast ? '0203359' : '01444';
    const current = {recent: [{id: prior}], next: {id: expected, at: due}};
    const shifted = {...current, next: {id: expected, at: due + 300000}};
    assert.equal(pendingDraw(null, current, shifted, due - 100), null);
    const waiting = pendingDraw(null, current, shifted, due);
    assert.deepEqual(waiting, {id: expected, since: due});
    assert.equal(pendingDraw(waiting, shifted, null, due + 1000), waiting);
    assert.equal(pendingDraw(waiting, shifted, {drawing: true}, due + 2000), waiting);
    assert.equal(pendingDraw(waiting, shifted, shifted, due + 3000), waiting);
    const check = {drawing: true, next: shifted.next};
    assert.equal(delayUntilCheck(game, check, due, waiting.since), fast ? 5000 : 10000);
    assert.equal(delayUntilCheck(game, check, due + 121000, waiting.since), 30000);
    assert.equal(delayUntilCheck(game, check, due + 299000, waiting.since), 1000);
    assert.equal(pendingDraw(waiting, shifted, {recent: [{id: expected}]}, due + 300000), null);
    assert.equal(
      pendingDraw(waiting, shifted, {recent: [{id: fast ? '0203360' : '01445'}]}, due + 300000),
      null,
    );
  }
});

test('an explicit waiting ID survives an old ok reply on the first visit', () => {
  const waiting = pendingDraw(null, null, {drawing: true, waiting: '0203359'}, 100);
  const old = {recent: [{id: '0203358'}], next: {id: '0203359', at: 300000}};
  assert.deepEqual(pendingDraw(waiting, null, old, 5000), {id: '0203359', since: 100});
  assert.deepEqual(pendingDraw(null, null, old, 301000), {id: '0203359', since: 300000});
});

test('Bingo18 one-minute placeholder triggers a recheck without a false draw deadline', () => {
  const feed = {
    schemaVersion: 2, runtt: 0, sync: {state:'ok'},
    lastResult: {ky:'0203392', date:'2026-12-30 08:11:00', kq:['5','2','1']},
    next_ky:'0203393', next_date:'2026-12-30 08:12:00',
  };
  const now = vietnamTime('2026-12-30 08:11:35');
  const first = readLive('bingo18', feed, now);
  assert.equal(first.next, null);
  assert.equal(delayUntilCheck('bingo18', first, now), 25000);
  const later = now + 31000;
  assert.equal(delayUntilCheck('bingo18', first, later), 5000);
  assert.equal(delayUntilCheck('bingo18', first, later + 60000), 30000);
  const fixed = readLive('bingo18', {...feed, next_date:'2026-12-30 08:17:00'}, later);
  assert.equal(fixed.next.id, feed.next_ky);
  assert.equal(pendingDraw(null, first, fixed, later), null);
  assert.equal(delayUntilCheck('bingo18', fixed, later), 294000);
  assert.equal(pendingDraw(null, fixed, fixed, fixed.next.at).id, feed.next_ky);
});
