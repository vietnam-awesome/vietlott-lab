import {load} from 'cheerio';
import {dayNumber} from '../statistics.mjs';

export const products = {
  lotto535: {slug: 'lotto-5-35', file: 'power535', selector: '.mg-ball', size: 6},
  keno: {slug: 'keno', file: 'keno', selector: '.kn-ball', size: 20, fast: true},
  bingo18: {slug: 'bingo-18', file: 'bingo18', selector: '.bgs-ball', size: 3, fast: true},
  max3d: {slug: 'max-3d', file: '3d', selector: '.m3-kq__line .m3-kq__tri', size: 20, max: true},
  max3dpro: {slug: 'max-3d-pro', file: '3d_pro', selector: '.m3-kq__line .m3-kq__tri', size: 20, max: true},
};
const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date());
const tierNames = ['Giải Đặc biệt', 'Giải Nhất', 'Giải Nhì', 'Giải ba'];

function tiers(result, official) {
  return tierNames.flatMap((name, i) => {
    const codes = result[official ? 'giai' + (i + 1) : name];
    if (!Array.isArray(codes) || codes.length !== 2 * (i + 1)) throw new Error('Invalid prize tier');
    return codes;
  });
}

export function normalize(name, id, date, values, source) {
  const game = products[name];
  const partial = source === 'pair' && game.max;
  const invalid = () => {
    throw new Error('Invalid ' + name + ' #' + id + ' on ' + date);
  };
  if (
    typeof id !== 'string' ||
    !(game.fast ? /^\d{7}$/ : /^\d{5}$/).test(id) ||
    !+id ||
    date > today ||
    !Array.isArray(values) ||
    values.length !== (partial ? 2 : game.size)
  )
    invalid();
  const day = dayNumber(date);
  if (game.max) {
    if (values.some((n) => typeof n !== 'string' || !/^\d{3}$/.test(n))) invalid();
    return {id, date, day, values, source};
  }
  if (!values.every((n) => Number.isInteger(n) || (typeof n === 'string' && /^\d{1,2}$/.test(n)))) invalid();
  const numbers = values.map(Number);
  const bonus = name === 'lotto535' ? numbers.pop() : null;
  const pool = {lotto535: 35, keno: 80, bingo18: 6}[name];
  if (
    numbers.some((n) => n < 1 || n > pool) ||
    (bonus !== null && (bonus < 1 || bonus > 12)) ||
    (name !== 'bingo18' && new Set(numbers).size !== numbers.length)
  )
    invalid();
  numbers.sort((a, b) => a - b);
  if (bonus !== null) numbers.push(bonus);
  return {id, date, day, values: numbers, source};
}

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
  const f = JSON.parse(raw);
  if (f.schemaVersion !== 2 || f.sync?.state !== 'ok' || f.runtt !== 0) throw new Error('Incomplete feed');
  const last = products[name].fast ? f.lastResult : {ky: f.live_ky, date: f.live_date, kq: f.kq};
  return [last, ...(f.recent ?? [])].map(({ky, date, kq}) => {
    if (!/^\d{4}-\d\d-\d\d (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(date))
      throw new Error('Invalid feed date');
    return normalize(name, ky, date.slice(0, 10), products[name].max ? tiers(kq, true) : kq, 'vn');
  });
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
