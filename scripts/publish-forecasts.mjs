import {execFileSync} from 'node:child_process';
import {readFile, writeFile} from 'node:fs/promises';
import {games} from '../src/catalog.js';
import {prepare} from '../src/eplus.mjs';
import {mergeRecent, readLive, resultURL} from '../web/live.js';

const file = 'data/eplus.json';
const ledger = JSON.parse(await readFile(file, 'utf8'));
const fresh = [];
for (const game of Object.keys(games)) {
  try {
    const response = await fetch(resultURL(game), {signal: AbortSignal.timeout(12000), cache: 'no-store'});
    if (!response.ok) throw Error('HTTP ' + response.status);
    const {next, recent} = readLive(game, await response.json());
    if (!next) throw Error('No confirmed upcoming draw');
    const saved = JSON.parse(await readFile('dist/data/' + game + '.json', 'utf8'));
    const history = mergeRecent(saved.recent, recent);
    const book = ledger[game] ??= {};
    // Retain recent draws and future picks. Older versions remain in Git.
    for (const id of Object.keys(book))
      if (Number(id) < Number(recent[0].id) - 100) delete book[id];
    for (const row of prepare(game, next, book, Date.now(), history)) {
      book[row.id] = row;
      fresh.push(row);
    }
  } catch (error) {
    console.warn('::warning::' + game + ' skipped: ' + error.message);
  }
}

function git(...args) {
  return execFileSync('git', args, {encoding: 'utf8'}).trim();
}
async function push(message) {
  await writeFile(file, JSON.stringify(ledger, null, 0) + '\n');
  git('add', file);
  git('-c', 'user.name=github-actions[bot]', '-c',
    'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-m', message);
  git('push', 'origin', 'HEAD:main');
}

if (fresh.length) {
  await push('ePlus: publish picks for upcoming draws');
  // A failed push or interrupted job leaves unconfirmed entries ineligible.
  const published = Date.now();
  const commit = git('rev-parse', 'HEAD');
  for (const row of fresh) Object.assign(row, {published, commit});
  await push('ePlus: record publication receipts after successful push');
}
