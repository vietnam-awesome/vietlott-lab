import {log, LogLevel} from '@crawlee/basic';
import test from 'node:test';
import assert from 'node:assert/strict';
import {cp, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {games, reconcile, Conflict, sourceInfo} from '../src/draws.js';
import {parseDraw, parseCSV} from '../statistics.mjs';
import {archivePage, latest, prizes} from '../src/extractors.js';
import {collect} from '../src/crawler.js';
import {build} from '../src/main.js';

// These tests intentionally inject unreachable and malformed sources.
log.setLevel(LogLevel.OFF);

const {power655: power, mega645: mega} = games;
const a = parseDraw(power, '00001', '2017-08-01', [5,10,14,23,24,38,35]);
const b = parseDraw(power, '00002', '2017-08-03', [1,2,3,4,5,6,7]);
const c = parseDraw(power, '00003', '2017-08-05', [1,2,3,4,5,8,6]);
const state = {official_through: 1, reference_through: 1, official_extra: [], prizes: {}};
const noPause = async () => {};

function table(...rows) {
  return '<table>' + rows.map(({id, date, main, bonus}) => {
    const balls = main.map(n => '<span class="mg-ball">' + n + '</span>').join('');
    const special = bonus ? '<span class="mg-ball mg-ball--sp">' + bonus + '</span>' : '';
    return '<tr><th><span class="mg-kq__id">#' + id + '</span></th>' +
      '<td>Ngày ' + date.split('-').reverse().join('.') + '</td><td>' + balls + special +
      '</td><td><button data-jg-draw="' + id + '"></button></td></tr>';
  }).join('') + '</table>';
}

function feed(row) {
  return {schemaVersion: 2, runtt: 0, sync: {state: 'ok'}, isSort: true, live_ky: row.id,
    live_date: row.date + ' 18:00:00', kq: [...row.main, row.bonus].map(n => String(n).padStart(2, '0')),
    gtks1: 1000, gtks2: 100, slgj: [0, 2], gt: [10, 2, 1], slg: [3, 4, 5]};
}

function jsonl(...rows) {
  return rows.map(d => JSON.stringify({id: d.id, date: d.date, result: [...d.main, d.bonus]})).join('\n');
}

test('archive rows preserve Power bonus and Mega dates and reject missing labels', () => {
  assert.deepEqual(archivePage(power, table(b, a)), [a, b]);
  const first = parseDraw(mega, '00001', '2016-07-20', [1,2,3,4,5,6]);
  assert.deepEqual(archivePage(mega, table(first)), [first]);
  for (const html of ['', table(a).replace(' mg-ball--sp',''), table(a).replace('#00001','#00004'),
    table(a).replace('01.08.2017', 'invalid'), table(c, a)]) {
    assert.throws(() => archivePage(power, html));
  }
});

test('media rejects live, incomplete, repeated or off-schedule draws', () => {
  assert.deepEqual(latest(power, feed(b)), b);
  for (const patch of [{runtt: 1}, {isSort: false}, {sync: {state: 'pending'}},
    {live_date: '2017-08-02 18:00:00'}, {kq: ['01']}, {kq: Array(7).fill('01')}]) {
    assert.throws(() => latest(power, {...feed(b), ...patch}));
  }
});

test('each shared jackpot counts once, even with multiple winners', () => {
  assert.equal(prizes(power, feed(b)).gross_vnd, 143);
  const raw = {gtks: 23449764000, next_gtks1: 12000000000, slgj: 1,
    gt: [10000000,300000,30000], slg: [24,1253,21205]};
  assert.equal(prizes(mega, raw).gross_vnd, 24701814000);
  for (const patch of [{slgj: -1}, {slg: []}, {gtks: 0}, {slg: [Number.MAX_SAFE_INTEGER,0,0]}]) {
    assert.throws(() => prizes(mega, {...raw, ...patch}));
  }
});

test('official sources progress independently of missing or delayed reference', () => {
  for (const source of [{archive: [a,b]}, {live: {draw: b}}, {archive: [b], reference: [a]}]) {
    const first = reconcile(power, [a], state, source);
    assert.deepEqual(first.draws, [a,b]);
    assert.equal(sourceInfo(power, first.draws, first.state).matched, false);
    const match = reconcile(power, first.draws, first.state, {reference: [a,b]});
    assert.equal(sourceInfo(power, match.draws, match.state).matched, true);
  }
});

test('fallback stays pending until the archive catches up', () => {
  const pending = reconcile(power, [a], state, {archive: [a], reference: [a,b]});
  assert.equal(sourceInfo(power, pending.draws, pending.state).pending, 1);
  const stale = reconcile(power, pending.draws, pending.state, {reference: [a]});
  assert.deepEqual(stale, pending);
  const recovery = reconcile(power, pending.draws, pending.state, {archive: [a,b]});
  assert.equal(sourceInfo(power, recovery.draws, recovery.state).pending, 0);
});

test('media confirmation survives an earlier pending gap and a subsequent outage', () => {
  const result = reconcile(power, [a], state, {live: {draw: c}, reference: [a,b,c]});
  assert.deepEqual(result.state.official_extra, [3]);
  assert.deepEqual(reconcile(power, result.draws, result.state, {reference: [a,b,c]}), result);
  const next = reconcile(power, result.draws, result.state, {archive: [a,b]});
  assert.equal(next.state.official_through, 3);
  assert.deepEqual(next.state.official_extra, []);
});

test('inconsistent sources, local history and prize corrections require review', () => {
  const other = {...b, bonus: 9};
  for (const source of [{archive: [a,b], reference: [a,other]}, {archive: [b], live: {draw: other}}]) {
    assert.throws(() => reconcile(power, [a], state, source), Conflict);
  }
  for (const source of [{reference: [a,other]}, {archive: [other]}]) {
    assert.throws(() => reconcile(power, [a,b], state, source), Conflict);
  }
  const saved = {...state, prizes: {'00002': prizes(power, feed(b))}};
  assert.throws(() => reconcile(power, [a,b], saved, {live: {draw: b, tiers: {}}}), Conflict);
});

test('no usable data or missing draw fails closed', () => {
  assert.throws(() => reconcile(power, [a], state, {}), /no usable source/);
  assert.throws(() => reconcile(power, [a], state, {live: {draw: c}}), /Expected draw/);
});

test('Crawlee retries a transient failure, follows pagination and reconciles both feeds', async () => {
  let attempts = 0;
  const get = async url => {
    if (url.includes('raw.githubusercontent')) return jsonl(a,b,c);
    if (url.includes('media.vietlott')) return JSON.stringify(feed(c));
    if (url.endsWith('?page=2')) return table(a);
    if (!attempts++) throw new Error('temporary timeout');
    return table(c,b);
  };
  const data = await collect({power655: state}, {get, pause: noPause});
  assert.equal(attempts, 2);
  assert.deepEqual(data.power655.archive, [a,b,c]);
  assert.deepEqual(data.power655.reference, [a,b,c]);
  assert.equal(data.power655.live.tiers.gross_vnd, 143);
});

test('Crawlee can recover through JSONL alone and full audit requires every page', async () => {
  const get = async url => url.includes('raw.githubusercontent') ? jsonl(a,b,c) :
    url.includes('media.vietlott') ? '{}' : table(c,b);
  const options = {get, pause: noPause};
  const data = await collect({power655: state}, options);
  assert.deepEqual(data.power655, {reference: [a,b,c]});
  await assert.rejects(collect({power655: state}, {...options, audit: true}), /full archive/);
});

test('bad reference cannot erase a valid official draw or a prize feed', async () => {
  const get = async url => url.includes('raw.githubusercontent') ? 'broken' :
    url.includes('media.vietlott') ? JSON.stringify(feed(b)) : table(b,a);
  const {power655} = await collect({power655: state}, {get, pause: noPause});
  assert.deepEqual(power655.archive, [a,b]);
  assert.equal(power655.reference, undefined);
  assert.equal(power655.live.draw.id, b.id);
});

test('conflict on the second game leaves all committed files untouched', async t => {
  const root = await mkdtemp(join(tmpdir(), 'vietlott-sync-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  await cp(new URL('../data/', import.meta.url), root, {recursive: true});
  // Reproduce a reference-only latest draw even on fully confirmed CI snapshots.
  const sourcePath = join(root, 'sources.json');
  const sources = JSON.parse(await readFile(sourcePath, 'utf8'));
  for (const [name, game] of Object.entries(games)) {
    const rows = parseCSV(await readFile(join(root, name + '.csv'), 'utf8'), game);
    sources[name].official_through = Number(rows.at(-2).id);
    sources[name].reference_through = Number(rows.at(-1).id);
    sources[name].official_extra = [];
  }
  await writeFile(sourcePath, JSON.stringify(sources));
  const original = new Map();
  for (const file of await readdir(root)) original.set(file, await readFile(join(root, file), 'utf8'));
  const get = async url => {
    const isPower = /power-6-55|power655/.test(url);
    const name = isPower ? 'power655' : 'mega645';
    if (url.includes('media.vietlott') || url.includes('raw.githubusercontent')) return '{}';
    // Include the last confirmed draw even when the reference source is ahead.
    const through = sources[name].official_through;
    const rows = parseCSV(original.get(name + '.csv'), games[name])
      .filter(row => Number(row.id) >= through).reverse();
    const draw = rows[0];
    if (!isPower) draw.main = [1,2,3,4,5,6].map(n => draw.main[0] === 1 ? n+1 : n);
    return table(...rows);
  };
  await assert.rejects(build({root, refresh: true, get, pause: noPause}),
    err => err instanceof Conflict && err.message.startsWith('mega-6-45 archive conflicts with stored draw #'));
  for (const [name, contents] of original) {
    assert.equal(await readFile(join(root, name), 'utf8'), contents);
  }
});

test('an invalid prize breakdown does not discard the official result', async () => {
  const get = async url => {
    if (url.includes('raw.githubusercontent')) return jsonl(a,b);
    if (url.includes('media.vietlott')) return JSON.stringify({...feed(b), gt: []});
    return table(b,a);
  };
  const {power655} = await collect({power655: state}, {get, pause: noPause});
  assert.equal(power655.live.tiers, undefined);
  assert.deepEqual(power655.live.draw, b);
  const result = reconcile(power, [a], state, power655);
  assert.equal(sourceInfo(power, result.draws, result.state).prizes, null);
});

test('incremental sync stops at the verified boundary while full audit reads through #1', async () => {
  const current = {power655: {...state, official_through: 2}};
  let older = 0;
  const get = async url => {
    if (url.includes('raw.githubusercontent')) return jsonl(a,b,c);
    if (url.includes('media.vietlott')) return JSON.stringify(feed(c));
    if (url.endsWith('?page=2')) {
      older++;
      return table(a);
    }
    return table(c,b);
  };
  const options = {get, pause: noPause};
  const incremental = await collect(current, options);
  assert.deepEqual(incremental.power655.archive, [b,c]);
  assert.equal(older, 0);
  const full = await collect(current, {...options, audit: true});
  assert.deepEqual(full.power655.archive, [a,b,c]);
  assert.equal(older, 1);
});
