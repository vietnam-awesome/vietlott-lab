// ePlus v1 is a reproducible experiment, not a claim of predictive power.
// A model change needs a new version so old picks can still be audited.
export const version = 'v1';
const domains = {
  power655: [1, 55, 6],
  mega645: [1, 45, 6],
  lotto535: [1, 35, 5],
  keno: [1, 80, 20],
  bingo18: [3, 18, 1],
  max3d: [0, 999, 2],
  max3dpro: [0, 999, 2],
};
export function scoredValues(game, values) {
  if (game === 'bingo18') return [values.reduce((sum, n) => sum + Number(n), 0)];
  return values.slice(0, domains[game][2]).map(Number);
}
export function predict(game, previous, target) {
  if (!previous || Number(previous.id) + 1 !== Number(target) || previous.id.length !== target.length)
    throw Error('Forecast requires the immediately preceding draw');
  const [min, max] = domains[game];
  const size = max - min + 1;
  const shift = (value, low, width) =>
    low + ((Number(value) - low + 1 + (Number(target) % (width - 1))) % width);
  const numbers = scoredValues(game, previous.values).map((n) => shift(n, min, size));
  if (game.startsWith('max') && numbers[0] === numbers[1]) numbers[1] = (numbers[1] + 1) % size;
  numbers.sort((a, b) => a - b);
  if (game === 'lotto535') numbers.push(shift(previous.values[5], 1, 12));
  return numbers;
}
export function validPick(game, pick) {
  if (!Object.hasOwn(domains, game) || !Array.isArray(pick)) return false;
  const [min, max, n] = domains[game];
  return (
    pick.length === n + Number(game === 'lotto535') &&
    pick.every(
      (value, i) =>
        Number.isInteger(value) &&
        (i === n ? value >= 1 && value <= 12 : value >= min && value <= max && (!i || value > pick[i - 1])),
    )
  );
}
export function validRecord(game, r) {
  return (
    r?.version === version &&
    typeof r.id === 'string' &&
    (/^(keno|bingo18)$/.test(game) ? /^\d{7}$/ : /^\d{5}$/).test(r.id) &&
    Number(r.id) > 1 &&
    Number.isSafeInteger(r.issued) &&
    r.issued > 0 &&
    Number.isSafeInteger(r.due) &&
    r.issued < r.due &&
    r.due < 8640000000000000 &&
    validPick(game, r.pick)
  );
}
export function issue(game, result, now) {
  const next = result?.next,
    previous = result?.recent?.[0];
  if (!previous || result.drawing || !next || !(now < next.at) || +previous.id + 1 !== +next.id) return null;
  const r = {version, id: next.id, issued: now, due: next.at, pick: predict(game, previous, next.id)};
  return validRecord(game, r) ? r : null;
}
export function compare(game, pick, values) {
  const [min, max, n] = domains[game];
  const actual = scoredValues(game, values);
  const hits = pick.slice(0, n).filter((v) => actual.includes(v)).length;
  const chance = new Set(actual).size / (max - min + 1);
  const bonus = game === 'lotto535' ? pick[5] === Number(values[5]) : null;
  if (bonus !== null) actual.push(Number(values[5]));
  return {actual, hits, total: n, chance, bonus, exact: hits === n && bonus !== false};
}
export function stats(rows) {
  const n = rows.length;
  if (!n) return null;
  const sum = (fn) => rows.reduce((s, r) => s + fn(r), 0);
  const hits = sum((r) => r.hits),
    total = sum((r) => r.total);
  return {
    n,
    hits,
    total,
    rate: hits / total,
    expected: sum((r) => r.chance) / n,
    exact: sum((r) => Number(r.exact)),
    bonus: rows[0].bonus === null ? null : sum((r) => Number(r.bonus)),
  };
}
// Receives only rows confirmed by Vietlott. Never match by date or array position.
export function settle(game, record, draw) {
  if (!draw || draw.id !== record.id) return record;
  const stamp = draw.time ? Date.parse(draw.date + 'T' + draw.time + ':00+07:00') : null;
  const issuedDay = new Date(record.issued + 7 * 3600000).toISOString().slice(0, 10);
  if (stamp !== null ? !(stamp > record.issued) : draw.date < issuedDay) return record;
  return {...record, date: draw.date, ...compare(game, record.pick, draw.values)};
}
export function simulate(game, draws, confirmed, limit = 100) {
  const rows = [];
  for (let i = draws.length - 1; i > 0 && rows.length < limit; i--) {
    const d = draws[i],
      prev = draws[i - 1];
    if (+prev.id + 1 !== +d.id || !confirmed(d) || !confirmed(prev)) continue;
    const pick = predict(game, prev, d.id);
    rows.push({id: d.id, date: d.date, pick, ...compare(game, pick, d.values)});
  }
  return {summary: stats(rows), rows: rows.slice(0, 10)};
}
