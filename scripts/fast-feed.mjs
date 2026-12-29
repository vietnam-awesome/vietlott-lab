import {readFile, writeFile} from 'node:fs/promises';
import {readLive, resultURL, mergeRecent} from '../web/live.js';

let available = 0;
for (const game of ['bingo18', 'keno']) {
  try {
    const response = await fetch(resultURL(game), {
      signal: AbortSignal.timeout(15000), cache: 'no-store', redirect: 'error',
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const feed = await response.json();
    const result = readLive(game, feed);
    if (result.drawing) continue;
    const path = 'fast-data/' + game + '.json';
    const saved = await readFile(path, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    const prior = saved ? JSON.parse(saved) : null;
    if (prior) mergeRecent(readLive(game, prior).recent, result.recent);
    // Preserve original timestamps and payloads for independent browser validation.
    const rows = new Map();
    for (const item of [feed.lastResult, ...(feed.recent ?? []), prior?.lastResult, ...(prior?.recent ?? [])]) {
      if (item && !rows.has(item.ky)) rows.set(item.ky, item);
    }
    const snapshot = {
      schemaVersion: 2, sync: {state: 'ok'}, runtt: 0,
      lastResult: feed.lastResult, next_ky: feed.next_ky, next_date: feed.next_date,
      recent: [...rows.values()].sort((a,b) => b.ky - a.ky).slice(1, 30),
    };
    readLive(game, snapshot);
    await writeFile(path, JSON.stringify(snapshot) + '\n');
    available++;
  } catch (error) {
    console.warn('::warning::' + game + ': ' + error.message);
  }
}
if (!available) console.warn('::warning::No completed draws available for refresh');
