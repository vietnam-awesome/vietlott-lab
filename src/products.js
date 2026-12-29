import {load} from 'cheerio';
import {products, normalize, tiers, feedDraws} from './results.js';
export {products, normalize} from './results.js';

export function secondary(name, text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const {date, id, result} = JSON.parse(line);
      return normalize(
        name,
        id.replace(/^#/, ''),
        date,
        products[name].max ? tiers(result, false) : result,
        'ref',
      );
    });
  return validateRows(
    name,
    rows.sort((a, b) => a.id - b.id),
  );
}

export function media(name, raw) {
  return feedDraws(name, JSON.parse(raw));
}

export function archive(name, html) {
  const game = products[name];
  const $ = load(html);
  const rows = [];
  for (const tr of $('tr')) {
    const row = $(tr);
    const cells = row.find(game.selector);
    if (!cells.length) continue;
    const id = row
      .find('th')
      .first()
      .text()
      .match(/#(\d+)/)?.[1];
    const parts = row
      .find('td')
      .first()
      .text()
      .match(/(\d\d)\.(\d\d)\.(\d{4})/);
    if (!id || !parts) throw new Error('Missing archive metadata');
    // Max 3D also renders the reverse combination and Max 3D+ in its archive.
    const values = cells.toArray().map((el) => $(el).text().replace(/\s/g, ''));
    rows.push(
      normalize(
        name,
        id,
        [parts[3], parts[2], parts[1]].join('-'),
        game.max ? values.slice(0, 2) : values,
        game.max ? 'pair' : 'vn',
      ),
    );
  }
  if (!rows.length) throw new Error('No archive rows');
  return rows;
}

export function validateRows(name, rows) {
  if (!rows.length) throw new Error('No draws for ' + name);
  for (const [i, row] of rows.entries()) {
    if (
      (!products[name].fast && Number(row.id) !== i + 1) ||
      (i && (row.id <= rows[i - 1].id || row.date < rows[i - 1].date))
    ) {
      throw new Error(name + ' inconsistent sequence at #' + row.id);
    }
  }
  return rows;
}

export function combine(name, saved, reference, official) {
  const map = new Map(saved.map((d) => [d.id, d]));
  const complete = [...reference, ...official.filter((d) => d.source !== 'pair')];
  for (const draw of [...complete, ...official.filter((d) => d.source === 'pair')]) {
    const old = map.get(draw.id);
    const pair = draw.source === 'pair';
    if (!old && pair) continue;
    if (
      old &&
      (old.date !== draw.date || old.values.slice(0, draw.values.length).join() !== draw.values.join())
    ) {
      throw new Error(name + ' conflict #' + draw.id);
    }
    const ref = draw.source === 'ref' || ['both', 'ref', 'ref+pair'].includes(old?.source);
    const vn = draw.source === 'vn' || ['vn', 'both'].includes(old?.source);
    const source = vn ? (ref ? 'both' : 'vn') : pair || old?.source === 'ref+pair' ? 'ref+pair' : 'ref';
    map.set(draw.id, {...(old ?? draw), source});
  }
  return validateRows(
    name,
    [...map.values()].sort((a, b) => a.id - b.id),
  );
}
