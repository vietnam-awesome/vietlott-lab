// Dates in the CSV are Vietnamese calendar dates. Convert both to UTC midnight
// so the visitor's time zone and daylight-saving transitions cannot change gaps.
function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid draw date');
  }
  return ms / 86400000;
}

export function readHistory(csv, game) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== 'id,date,n1,n2,n3,n4,n5,n6,bonus') throw new Error('Unexpected CSV');
  let previous = '';
  const draws = lines.map((line, index) => {
    const [id, date, ...fields] = line.split(',');
    const bonusField = fields.pop();
    const main = fields.map(Number);
    const bonus = bonusField === '' ? null : Number(bonusField);
    const balls = bonus === null ? main : [...main, bonus];
    if (id !== String(index + 1).padStart(5, '0') || date <= previous ||
        main.length !== 6 || (game.pool === 55) !== (bonus !== null) ||
        new Set(balls).size !== balls.length ||
        balls.some(n => !Number.isInteger(n) || n < 1 || n > game.pool)) {
      throw new Error('Invalid draw #' + id);
    }
    previous = date;
    return {id, date, day: dayNumber(date), main, bonus};
  });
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
