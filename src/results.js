import {dayNumber, parseDraw} from '../statistics.mjs';

export const products = {
  lotto535: {slug: 'lotto-5-35', file: 'power535', selector: '.mg-ball', size: 6},
  keno: {slug: 'keno', file: 'keno', selector: '.kn-ball', size: 20, fast: true},
  bingo18: {slug: 'bingo-18', file: 'bingo18', selector: '.bgs-ball', size: 3, fast: true},
  max3d: {slug: 'max-3d', file: '3d', selector: '.m3-kq__line .m3-kq__tri', size: 20, max: true},
  max3dpro: {slug: 'max-3d-pro', file: '3d_pro', selector: '.m3-kq__line .m3-kq__tri', size: 20, max: true},
};
const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'});
// Refresh the Vietnam date after midnight, even if a browser tab stays open.
let midnight = 0,
  today;
function todayVN() {
  const now = Date.now();
  if (now >= midnight) {
    today = calendar.format(now);
    midnight = Date.parse(today + 'T00:00:00+07:00') + 86400000;
  }
  return today;
}
const tierNames = ['Giải Đặc biệt', 'Giải Nhất', 'Giải Nhì', 'Giải ba'];

export function tiers(result, official) {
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
    date > todayVN() ||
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

export function feedDraws(name, f) {
  if (f.schemaVersion !== 2 || f.sync?.state !== 'ok' || f.runtt !== 0) throw new Error('Incomplete feed');
  const last = products[name].fast ? f.lastResult : {ky: f.live_ky, date: f.live_date, kq: f.kq};
  return [last, ...(f.recent ?? [])].map(({ky, date, kq}) => {
    if (!/^\d{4}-\d\d-\d\d (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(date))
      throw new Error('Invalid feed date');
    return normalize(name, ky, date.slice(0, 10), products[name].max ? tiers(kq, true) : kq, 'vn');
  });
}

export function mainDraw(game, feed) {
  if (
    feed.schemaVersion !== 2 ||
    feed.sync?.state !== 'ok' ||
    feed.runtt !== 0 ||
    feed.isSort !== true ||
    !Array.isArray(feed.kq) ||
    !feed.kq.every((n) => typeof n === 'string' && /^\d{2}$/.test(n)) ||
    !/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(feed.live_date)
  ) {
    throw new Error('Live or incomplete result');
  }
  const draw = parseDraw(game, feed.live_ky, feed.live_date.slice(0, 10), feed.kq.map(Number));
  return draw;
}

export function prizes(game, feed) {
  // Never take the upcoming jackpot: it may already be reset after a win.
  const pots = game.pool === 55 ? [feed.gtks1, feed.gtks2] : [feed.gtks];
  const winners = game.pool === 55 ? feed.slgj : [feed.slgj];
  if (
    !Array.isArray(winners) ||
    winners.length !== pots.length ||
    ![feed.gt, feed.slg].every((list) => Array.isArray(list) && list.length === 3)
  ) {
    throw new Error('Invalid prize tiers');
  }
  const amounts = [...pots, ...feed.gt];
  const counts = [...winners, ...feed.slg];
  if (
    amounts.some((n) => !Number.isSafeInteger(n) || n <= 0) ||
    counts.some((n) => !Number.isSafeInteger(n) || n < 0)
  )
    throw new Error('Invalid prize values');
  // Split jackpots count just once. The remaining three amounts are per winner.
  const gross = amounts.reduce(
    (sum, value, i) => sum + value * (i < pots.length ? Math.min(1, counts[i]) : counts[i]),
    0,
  );
  if (!Number.isSafeInteger(gross)) throw new Error('Invalid prize total');
  return {amounts, counts, gross_vnd: gross};
}
