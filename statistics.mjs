// Calendar days in Vietnam, independent of the browser or runner time zone.
export function dayNumber(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date');
  const ms = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid draw date');
  }
  return ms / 86400000;
}

export function parseDraw({pool}, id, date, balls) {
  if (typeof id !== 'string' || !/^\d{5}$/.test(id) || Number(id) === 0 ||
      !Array.isArray(balls) || balls.length !== (pool === 55 ? 7 : 6) ||
      new Set(balls).size !== balls.length ||
      balls.some(n => !Number.isInteger(n) || n < 1 || n > pool)) {
    throw new Error('Invalid draw #' + id);
  }
  const main = balls.slice(0, 6).sort((a, b) => a - b);
  return {id, date, day: dayNumber(date), main, bonus: balls[6] ?? null};
}

export const header = 'id,date,n1,n2,n3,n4,n5,n6,bonus';

export function parseCSV(csv, game) {
  const [columns, ...lines] = csv.trimEnd().split(/\r?\n/);
  if (columns !== header || !lines.length) throw new Error('Unexpected CSV');
  let previous = '';
  return lines.map((line, index) => {
    const [id, date, ...fields] = line.split(',');
    if (fields.length !== 7 || Number(id) !== index + 1 || date <= previous ||
        (game.pool === 45 && fields.pop() !== '') || fields.some(n => !/^\d{1,2}$/.test(n))) {
      throw new Error('Invalid CSV row #' + id);
    }
    previous = date;
    return parseDraw(game, id, date, fields.map(Number));
  });
}

export function readHistory(csv, game) {
  const draws = parseCSV(csv, game);
  const last = draws.at(-1);
  if (!last || last.id !== game.latest || last.date !== game.end ||
      last.bonus !== game.bonus || last.main.join() !== game.main.join()) {
    throw new Error('CSV and report are from different snapshots');
  }
  return draws;
}

export function statistics(draws, pool, size, includeBonus = false) {
  if (!Number.isInteger(size) || size < 1 || size > draws.length) {
    throw new RangeError('Invalid frequency window');
  }
  const rows = Array.from({length: pool}, (_, i) => ({
    number: i + 1, count: 0, date: null, days: null, skipped: null
  }));
  const latest = draws.at(-1);
  for (let i = draws.length - 1; i >= 0; i--) {
    const draw = draws[i];
    const numbers = includeBonus && draw.bonus !== null ? [...draw.main, draw.bonus] : draw.main;
    for (const number of numbers) {
      const row = rows[number - 1];
      if (i >= draws.length - size) row.count++;
      if (row.date === null) {
        row.date = draw.date;
        row.days = latest.day - draw.day;
        row.skipped = draws.length - 1 - i;
      }
    }
  }
  return rows;
}

export function rank(rows, metric) {
  return [...rows].sort((a, b) =>
    (b[metric] ?? -1) - (a[metric] ?? -1) || a.number - b.number);
}

export function gapBand(days) {
  if (days === null) return 'unknown';
  if (days === 0) return 'now';
  if (days <= 14) return 'short';
  if (days <= 29) return 'medium';
  return 'long';
}
