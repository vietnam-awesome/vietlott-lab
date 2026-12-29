import {fileURLToPath} from 'node:url';
import {readFile, readdir} from 'node:fs/promises';
import {gzipSync, gunzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import {BasicCrawler, MemoryStorageBackend} from '@crawlee/basic';
import {products, normalize, validateRows, combine, secondary, media, archive} from './products.js';
import {download} from './crawler.js';
import {publish} from './main.js';

const root = new URL('../data/', import.meta.url);
export function columns(name) {
  const game = products[name];
  const fields = Array.from({length: game.size}, (_, i) =>
    name === 'lotto535' && i === 5 ? 'bonus' : 'n' + (i + 1),
  );
  return ['id', 'date', ...fields, 'source'].join(',');
}

export function csv(name, rows) {
  return [columns(name), ...rows.map((d) => [d.id, d.date, ...d.values, d.source].join(',')), ''].join('\n');
}

// Small archives by quarter keep past periods stable and the most recent period cheap to replace.
export function serialize(name, rows) {
  if (!products[name].fast) return {[name + '.csv']: csv(name, rows)};
  const groups = Object.groupBy(rows, (d) => d.date.slice(0, 4) + 'Q' + Math.ceil(+d.date.slice(5, 7) / 3));
  return Object.fromEntries(
    Object.entries(groups).map(([key, group]) => [
      name + '-' + key + '.csv.gz',
      gzipSync(csv(name, group), {level: 9}),
    ]),
  );
}

export async function history(name) {
  const files = (await readdir(root))
    .filter((file) =>
      products[name].fast
        ? new RegExp('^' + name + '-[0-9]{4}Q[1-4]\\.csv\\.gz$').test(file)
        : file === name + '.csv',
    )
    .sort();
  const rows = [];
  for (const file of files) {
    const data = await readFile(new URL(file, root));
    const [head, ...lines] = (products[name].fast ? gunzipSync(data) : data).toString().trimEnd().split('\n');
    if (head !== columns(name) || !lines.length) throw new Error('Invalid CSV ' + file);
    for (const line of lines) {
      const [id, date, ...values] = line.split(',');
      const source = values.pop();
      if (!['vn', 'ref', 'both'].includes(source) && !(products[name].max && source === 'ref+pair')) {
        throw new Error('Invalid provenance #' + id);
      }
      rows.push(normalize(name, id, date, values, source));
    }
  }
  return validateRows(name, rows);
}

export async function refreshProducts({get = download, pause = sleep, bootstrap = false} = {}) {
  const files = {};
  for (const [name, game] of Object.entries(products)) {
    const saved = bootstrap ? [] : await history(name);
    const confirmed = saved.findLast((d) => d.source !== 'ref');
    const urls = {
      html: 'https://vietlott.vn/vi/san-pham/' + game.slug + '/ket-qua.html',
      feed: 'https://media.vietlott.vn/vlp-results/draws/results/' + name + '.json',
      ref: 'https://raw.githubusercontent.com/vietvudanh/vietlott-data/main/data/' + game.file + '.jsonl',
    };
    const job = (source, page = 1) => ({
      url: urls[source] + (page > 1 ? '?page=' + page : ''),
      userData: {source, page},
    });
    let reference = [];
    const official = [];
    const crawler = new BasicCrawler({
      storageBackend: new MemoryStorageBackend(),
      maxConcurrency: 2,
      maxRequestRetries: 2,
      requestHandlerTimeoutSecs: 60,
      async requestHandler({request, addRequests}) {
        const {source, page} = request.userData;
        if (request.retryCount || page > 1) await pause(1000);
        const raw = await get(request.url, source === 'ref' && game.fast ? 64_000_000 : 4_000_000);
        if (source === 'ref') reference = secondary(name, raw);
        if (source === 'feed') official.push(...media(name, raw));
        if (source === 'html') {
          const rows = archive(name, raw);
          official.push(...rows);
          const target = confirmed?.id ?? reference.at(-1)?.id;
          // Bound catch-up after an outage. The reference can fill older gaps.
          if (target && rows.at(-1).id > target && page < 40) await addRequests([job('html', page + 1)]);
        }
      },
      async failedRequestHandler({request, log}, error) {
        log.warning(request.url + ': ' + error.message);
      },
    });
    // Bootstrap needs the reference boundary before paginating.
    if (bootstrap) reference = secondary(name, await get(urls.ref, 64_000_000));
    await crawler.run((bootstrap ? ['feed', 'html'] : ['ref', 'feed', 'html']).map((s) => job(s)));
    if (!reference.length && !official.some((d) => d.source === 'vn'))
      throw new Error(name + ': no complete source');
    const rows = combine(name, saved, reference, official);
    Object.assign(files, serialize(name, rows));
    console.log(name, rows.length, '#' + rows.at(-1).id, rows.at(-1).source);
  }
  await publish(fileURLToPath(root), files);
}

if (import.meta.main) await refreshProducts();
