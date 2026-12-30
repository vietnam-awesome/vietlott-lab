import {benchmark} from '../src/benchmark.mjs';
import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {readHistory} from '../statistics.mjs';
import {products} from '../src/products.js';
import {history, csv} from '../src/sync.js';
import {analyze} from '../src/analysis.js';
import {insights} from '../src/insights.js';
import {publishDiscovery} from './discovery.js';

const summaries = {};
const details = {};
const forecasts = JSON.parse(await readFile('data/eplus.json', 'utf8'));
const report = JSON.parse(await readFile('data/report.json', 'utf8'));
await mkdir('dist/data', {recursive: true});
for (const file of ['report.json', 'sources.json', 'LICENSE'])
  await copyFile('data/' + file, 'dist/data/' + file);
await copyFile('node_modules/@fontsource/be-vietnam-pro/LICENSE', 'dist/font-license.txt');
await copyFile('web/beui/LICENSE', 'dist/beui-license.txt');
for (const name of [...Object.keys(report), ...Object.keys(products)]) {
  const game = report[name];
  let draws, source;
  if (game) {
    const raw = await readFile('data/' + name + '.csv', 'utf8');
    draws = readHistory(raw, game).map((d) => ({
      ...d,
      values: d.bonus === null ? d.main : [...d.main, d.bonus],
    }));
    source = game.source;
    await writeFile('dist/data/' + name + '.csv', raw);
  } else {
    draws = await history(name);
    const flag = draws.at(-1).source;
    source = {
      official: ['vn', 'both'].includes(flag),
      matched: flag === 'both',
      pair: flag === 'ref+pair',
      pending: draws.filter((d) => ['ref', 'ref+pair'].includes(d.source)).length,
    };
    await writeFile('dist/data/' + name + '.csv', csv(name, draws));
  }
  const summary = {...analyze(name, draws), source, test: game?.test};
  summaries[name] = {...summary, forecasts: forecasts[name] ?? {}, benchmark: benchmark(name, draws)};
  details[name] = insights(name, draws, summary.windows);
  await writeFile('dist/data/insights-' + name + '.json', JSON.stringify(details[name]));
  await writeFile('dist/data/' + name + '.json', JSON.stringify(summaries[name]));
  console.log(name, draws.length, 'draws, missing IDs within range:', summary.missing);
}

await publishDiscovery(summaries, details);
