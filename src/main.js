import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {readFile, writeFile, rename, mkdtemp, rm} from 'node:fs/promises';
import {parseCSV} from '../statistics.mjs';
import {games, asCSV, validate, reconcile, referenceRows} from './draws.js';
import {summarize} from './research.js';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
const json = value => JSON.stringify(value, null, 2) + '\n';

async function readIfPresent(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return null;
  }
}

export async function publish(root, files) {
  const staging = await mkdtemp(join(root, '.refresh-'));
  try {
    for (const [name, contents] of Object.entries(files)) {
      await writeFile(join(staging, name), contents);
    }
    for (const name of Object.keys(files)) {
      await rename(join(staging, name), join(root, name));
    }
  } finally {
    await rm(staging, {recursive: true, force: true});
  }
}

export async function build({root = dataDir, refresh = false, audit = false, sourceDir, get, pause} = {}) {
  if ([refresh, audit, sourceDir].filter(Boolean).length > 1) {
    throw new Error('Choose only one of --refresh, --audit or --source-dir');
  }
  const states = JSON.parse(await readIfPresent(join(root, 'sources.json')) ?? '{}');
  const histories = {};
  const report = {};
  const files = {};
  for (const [name, game] of Object.entries(games)) {
    const csv = await readIfPresent(join(root, name + '.csv'));
    histories[name] = csv === null ? [] : validate(game, parseCSV(csv, game));
    states[name] ??= {official_through: 0, reference_through: 0, official_extra: [], prizes: {}};
  }
  const online = refresh || audit;
  const results = online ? await (await import('./crawler.js')).collect(states, {audit, get, pause}) : {};
  for (const [name, game] of Object.entries(games)) {
    let rows = histories[name];
    if (sourceDir) {
      results[name] = {reference: referenceRows(game, await readFile(join(sourceDir, game.file), 'utf8'))};
    }
    if (online || sourceDir) {
      const merged = reconcile(game, rows, states[name], results[name]);
      states[name] = merged.state;
      rows = merged.draws;
      files[name + '.csv'] = asCSV(rows);
    }
    if (!rows.length) throw new Error(name + ': missing history');
    const summary = summarize(game, rows, states[name]);
    report[name] = summary;
    const state = states[name];
    console.log(name + ' #' + summary.latest + ' | official through ' + state.official_through +
      ' | reference through ' + state.reference_through + ' | pending ' + summary.source.pending);
  }
  // Stage nothing until both products have passed comparison and analysis.
  if (online || sourceDir) files['sources.json'] = json(states);
  files['report.json'] = json(report);
  await publish(root, files);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {values} = parseArgs({options: {
    refresh: {type: 'boolean'}, audit: {type: 'boolean'}, 'source-dir': {type: 'string'}
  }});
  if (values['source-dir'] === '') throw new Error('Missing JSONL directory');
  await build({refresh: values.refresh, audit: values.audit, sourceDir: values['source-dir']});
}
