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
  if (feed.schemaVersion !== 2 || feed.sync?.state !== 'ok' || feed.runtt !== 0 ||
      feed.isSort !== true || !Array.isArray(feed.kq) ||
      !feed.kq.every(n => typeof n === 'string' && /^\d{2}$/.test(n)) ||
      !/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(feed.live_date)) {
    throw new Error('Live or incomplete result');
  }
  const draw = parseDraw(game, feed.live_ky, feed.live_date.slice(0, 10), feed.kq.map(Number));
  return validate(game, [draw], Number(draw.id))[0];
}

export function prizes(game, feed) {
  // Never take the upcoming jackpot: it may already be reset after a win.
  const pots = game.pool === 55 ? [feed.gtks1, feed.gtks2] : [feed.gtks];
  const winners = game.pool === 55 ? feed.slgj : [feed.slgj];
  if (!Array.isArray(winners) || winners.length !== pots.length ||
      ![feed.gt, feed.slg].every(list => Array.isArray(list) && list.length === 3)) {
    throw new Error('Invalid prize tiers');
  }
  const amounts = [...pots, ...feed.gt];
  const counts = [...winners, ...feed.slg];
  if (amounts.some(n => !Number.isSafeInteger(n) || n <= 0) ||
      counts.some(n => !Number.isSafeInteger(n) || n < 0)) throw new Error('Invalid prize values');
  // Split jackpots count just once. The remaining three amounts are per winner.
  const gross = amounts.reduce((sum, value, i) =>
    sum + value * (i < pots.length ? Math.min(1, counts[i]) : counts[i]), 0);
  if (!Number.isSafeInteger(gross)) throw new Error('Invalid prize total');
  return {amounts, counts, gross_vnd: gross};
}
