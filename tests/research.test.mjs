import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp, readFile, writeFile, rm, cp, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseDraw, parseCSV} from '../statistics.mjs';
import {games, referenceDraw, validate, asCSV, sourceInfo} from '../src/draws.js';
import {backtest, summarize} from '../src/research.js';
import {build} from '../src/main.js';
import {serve} from '../scripts/serve.js';

const {power655: power, mega645: mega} = games;
const data = new URL('../data/', import.meta.url);
const load = file => readFile(new URL(file, data), 'utf8');

test('only the known Power reference error is repaired', () => {
  const wrong = {id: '00944', date: '2022-09-23', result: [1, 12, 21, 28, 30, 44]};
  const fixed = referenceDraw(power, wrong);
  assert.equal(fixed.date, '2023-10-14');
  assert.deepEqual(fixed.main, [8, 23, 30, 34, 38, 47]);
  assert.equal(fixed.bonus, 10);
  assert.equal(referenceDraw(mega, wrong).date, wrong.date);
  assert.throws(() => referenceDraw(power, {...wrong, result: [1, 12, 21, 28, 30, 45]}));
  assert.throws(() => parseDraw(power, wrong.id, wrong.date, wrong.result));
});

test('strict integers, range, dates, IDs, size and distinct special number', () => {
  const balls = [1,2,3,4,5,6,7];
  for (const bad of [balls.slice(1), [...balls,8], [1,2,3,4,5,6,6], [1,2,3,4,5,6,56],
    [true,2,3,4,5,6,7], [1.1,2,3,4,5,6,7], [0,2,3,4,5,6,7]]) {
    assert.throws(() => parseDraw(power, '00001', '2017-08-01', bad));
  }
  assert.throws(() => parseDraw(power, '00001', '2017-02-29', balls));
  assert.throws(() => parseDraw(power, 1, '2017-08-01', balls));
  assert.throws(() => parseDraw(mega, '00001', '2017-08-01', balls));
});

test('reject missing or duplicate IDs, duplicate, future or off-schedule dates', () => {
  const draw = (id, date) => parseDraw(power, id, date, [1,2,3,4,5,6,7]);
  const first = draw('00001', '2017-08-01');
  for (const tail of [first, draw('00003', '2017-08-03'), draw('00002','2017-08-01'),
    draw('00002','2017-08-02'), draw('00002','2017-08-05')]) {
    assert.throws(() => validate(power, [first, tail], 1, '2017-08-04'));
  }
  assert.throws(() => validate(mega, []));
});

test('report and CSV snapshots round-trip exactly', async () => {
  const states = JSON.parse(await load('sources.json'));
  const report = {};
  for (const [name, game] of Object.entries(games)) {
    const csv = await load(name + '.csv');
    const rows = validate(game, parseCSV(csv, game));
    assert.equal(asCSV(rows), csv);
    report[name] = summarize(game, rows, states[name]);
    for (const hist of Object.values(report[name].test.hits)) {
      assert.equal(hist.reduce((a,b) => a+b), rows.length - 100);
    }
    for (const win of report[name].windows) assert.equal(win.counts.reduce((a,b) => a+b), win.size * 6);
  }
  assert.equal(JSON.stringify(report, null, 2) + '\n', await load('report.json'));
});

test('backtest evicts old draws, keeps bonus separate and never ranks on target', () => {
  const low = {main: [1,2,3,4,5,6], bonus: 7};
  const high = {main: [7,8,9,10,11,12], bonus: 1};
  const result = backtest([low, high, low], 12, 1);
  assert.equal(result.hits.hot[0], 2);
  assert.equal(result.hits.cold[6], 2);
  assert.equal(result.random, 3);
  assert.equal(backtest([low, high, low], 12, 2).hits.hot[6], 1);
  assert.throws(() => backtest([low, high], 12, 2));
  assert.throws(() => backtest([low, high], 12, 0));
});

test('source markers cannot exceed history, duplicate or mask missing evidence', () => {
  const rows = [{id: '00002'}];
  const state = {official_through: 1, reference_through: 1, prizes: {}};
  for (const patch of [{}, {official_through: 3}, {official_extra: [2,2]}, {official_extra: [0]}]) {
    assert.throws(() => sourceInfo(power, rows, {...state, ...patch}));
  }
});

test('local import keeps Mega #00001–00197 and leaves all files intact on failure', async t => {
  const root = await mkdtemp(join(tmpdir(), 'vietlott-local-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  await cp(data, root, {recursive: true});
  const files = await readdir(root);
  for (const [key, game] of Object.entries(games)) {
    const rows = parseCSV(await load(key + '.csv'), game).slice(game.first - 1);
    const jsonl = rows.map(d => JSON.stringify({id: d.id, date: d.date,
      result: d.bonus === null ? d.main : [...d.main, d.bonus]})).join('\n');
    await writeFile(join(root, game.file), jsonl);
  }
  await build({root, sourceDir: root});
  await writeFile(join(root, mega.file), 'not JSON');
  await assert.rejects(build({root, sourceDir: root}), SyntaxError);
  await assert.rejects(build({root, refresh: true, audit: true}), /only one/);
  for (const file of files) assert.equal(await readFile(join(root, file), 'utf8'), await load(file));
});

test('local server serves dashboard modules and data only', async t => {
  const server = serve();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const path of ['/', '/app.js', '/tests/dashboard.html', '/data/report.json', '/data/mega645.csv']) {
    assert.equal((await fetch(url + path)).status, 200);
  }
  assert.match((await fetch(url + '/statistics.mjs')).headers.get('content-type'), /javascript/);
  for (const path of ['/.env', '/src/main.js', '/node_modules/', '/%2e%2e/.git/config']) {
    assert.equal((await fetch(url + path)).status, 404);
  }
});

test('rebuilding the offline report requires no downloads and preserves all other files', async t => {
  const root = await mkdtemp(join(tmpdir(), 'vietlott-offline-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  await cp(data, root, {recursive: true});
  await rm(join(root, 'report.json'));
  let requests = 0;
  await build({root, get: () => { requests++; }});
  assert.equal(requests, 0);
  for (const file of await readdir(data)) {
    assert.equal(await readFile(join(root, file), 'utf8'), await load(file));
  }
});
