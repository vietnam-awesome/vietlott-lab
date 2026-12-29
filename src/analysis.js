// Keep domains separate when the same label refers to different events.
export const modes = {
  power655: [
    ['Số chính', 1, 55, (v) => v.slice(0, 6)],
    ['Cả số đặc biệt', 1, 55],
  ],
  mega645: [['Số chính', 1, 45]],
  lotto535: [
    ['Số chính', 1, 35, (v) => v.slice(0, 5)],
    ['Số đặc biệt', 1, 12, (v) => v.slice(5)],
  ],
  keno: [['Số trúng', 1, 80]],
  bingo18: [
    ['Tổng điểm', 3, 18, (v) => [v[0] + v[1] + v[2]]],
    ['Mặt xúc xắc', 1, 6],
  ],
  max3d: [
    ['Đặc biệt', 0, 999, (v) => v.slice(0, 2)],
    ['Tất cả giải', 0, 999],
  ],
};
modes.max3dpro = modes.max3d;

export function analyze(name, draws) {
  const last = draws.at(-1);
  const sizes = [10, 30, 100, 500].filter((n) => n < draws.length).concat(draws.length);
  const windows = sizes.map((size) => ({size, start: draws.at(-size).date}));
  const series = modes[name].map(([label, min, max, pick = (v) => v]) => {
    const rows = Array.from({length: max - min + 1}, (_, i) => ({
      number: i + min,
      date: null,
      days: null,
      skipped: null,
      counts: sizes.map(() => 0),
    }));
    let window = 0;
    for (let i = 0; i < draws.length; i++) {
      if (i === sizes[window]) window++;
      const draw = draws[draws.length - 1 - i];
      for (const value of pick(draw.values)) {
        const row = rows[Number(value) - min];
        row.counts[window]++;
        if (row.date === null) {
          row.date = draw.date;
          row.days = last.day - draw.day;
          row.skipped = i;
        }
      }
    }
    // Convert disjoint buckets into cumulative windows.
    for (const row of rows) for (let i = 1; i < sizes.length; i++) row.counts[i] += row.counts[i - 1];
    return {label, rows};
  });
  return {
    windows,
    series,
    missing: Number(last.id) - Number(draws[0].id) + 1 - draws.length,
    recent: draws
      .slice(-30)
      .reverse()
      .map(({id, date, values}) => ({id, date, values})),
  };
}
