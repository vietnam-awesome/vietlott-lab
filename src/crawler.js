import {setTimeout as sleep} from 'node:timers/promises';
import {BasicCrawler, MemoryStorageBackend, NonRetryableError} from '@crawlee/basic';
import {games, referenceRows} from './draws.js';
import {archivePage, latest, prizes} from './extractors.js';

const agent = 'Vietlott-Lab/1.0 (+https://github.com/vietnam-awesome/vietlott-lab)';
const maxBytes = 4_000_000;

export async function download(url, limit = maxBytes) {
  const response = await fetch(url, {
    headers: {'User-Agent': agent}, signal: AbortSignal.timeout(15_000), redirect: 'error'
  });
  if (!response.ok) {
    await response.body?.cancel();
    const ErrorType = response.status >= 500 ? Error : NonRetryableError;
    throw new ErrorType('HTTP ' + response.status);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > limit) throw new NonRetryableError('Oversized response');
    chunks.push(chunk);
  }
  return new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks));
}

function job(name, source, page = 1) {
  const game = games[name];
  const urls = {
    archive: 'https://vietlott.vn/vi/san-pham/' + game.slug + '/ket-qua.html',
    media: 'https://media.vietlott.vn/vlp-results/draws/results/' + name + '.json',
    reference: 'https://raw.githubusercontent.com/vietvudanh/vietlott-data/main/data/' + game.file
  };
  return {url: urls[source] + (page === 1 ? '' : '?page=' + page), userData: {name, source, page}};
}

// Only download and extract here. Conflicts are checked after the queue drains,
// outside the retry/fallback path so they can never be mistaken for outages.
export async function collect(states, {audit = false, get = download, pause = sleep} = {}) {
  const results = {};
  const pages = {};
  const seeds = [];
  for (const name of Object.keys(states)) {
    results[name] = {};
    pages[name] = [];
    seeds.push(job(name, 'archive'), job(name, 'media'), job(name, 'reference'));
  }
  const crawler = new BasicCrawler({
    storageBackend: new MemoryStorageBackend(),
    maxConcurrency: 2,
    maxRequestRetries: 2,
    requestHandlerTimeoutSecs: 30,
    async requestHandler({request, addRequests, log}) {
      const {name, source, page} = request.userData;
      const game = games[name];
      const result = results[name];
      if (request.retryCount) await pause(1000 * request.retryCount);
      if (page > 1) await pause(1000);
      const body = await get(request.url);
      if (source === 'reference') {
        result.reference = referenceRows(game, body);
      } else if (source === 'media') {
        const feed = JSON.parse(body);
        const draw = latest(game, feed);
        let tiers;
        try {
          tiers = prizes(game, feed);
        } catch (err) {
          log.warning(name + ' #' + draw.id + ': ' + err.message);
        }
        result.live = {draw, tiers};
      } else {
        const rows = archivePage(game, body);
        const prior = pages[name][page - 2];
        if (page > 1 && Number(rows.at(-1).id) + 1 !== Number(prior[0].id)) {
          throw new NonRetryableError('Archive pagination changed at page ' + page);
        }
        pages[name][page - 1] = rows;
        const target = audit ? 1 : Math.max(1, states[name].official_through);
        if (Number(rows[0].id) > target) {
          await addRequests([job(name, source, page + 1)]);
        } else {
          result.archive = [...pages[name]].reverse().flat();
        }
      }
    },
    async failedRequestHandler({request, log}, err) {
      log.warning(request.url + ' unavailable: ' + err.message);
    }
  });
  await crawler.run(seeds);
  for (const [name, result] of Object.entries(results)) {
    if (audit && (!result.archive || Number(result.archive.at(-1).id) < states[name].official_through)) {
      throw new Error(name + ': full archive unavailable');
    }
  }
  return results;
}
