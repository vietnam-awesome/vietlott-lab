import {mainDraw} from './results.js';
export {prizes} from './results.js';
import {load} from 'cheerio';
import {parseDraw} from '../statistics.mjs';
import {validate} from './draws.js';

export function archivePage(game, html) {
  const $ = load(html);
  const rows = [];
  for (const element of $('tr:has(.mg-kq__id)')) {
    const row = $(element);
    const id = row.find('[data-jg-draw]').attr('data-jg-draw');
    const date = row.find('td').first().text().match(/\b(\d{2})\.(\d{2})\.(\d{4})\b/);
    if (!id || !row.find('.mg-kq__id').text().includes('#' + id) || !date) {
      throw new Error('Unrecognized archive row');
    }
    const numbers = row.find('.mg-ball').toArray().map((ball, i) => {
      const text = $(ball).text().trim();
      if ($(ball).hasClass('mg-ball--sp') !== (i === 6) || !/^\d{1,2}$/.test(text)) {
        throw new Error('Invalid ball layout for #' + id);
      }
      return Number(text);
    });
    rows.push(parseDraw(game, id, [date[3], date[2], date[1]].join('-'), numbers));
  }
  if (!rows.length) throw new Error('No completed results');
  return validate(game, rows, Number(rows.at(-1).id));
}

export function latest(game, feed) {
  const draw = mainDraw(game, feed);
  return validate(game, [draw], Number(draw.id))[0];
}
