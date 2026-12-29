import {statistics} from '../statistics.mjs';
import {sourceInfo} from './draws.js';

export function backtest(draws, pool, lookback = 100) {
  const trials = draws.length - lookback;
  if (!Number.isInteger(lookback) || lookback < 1 || trials < 1) {
    throw new Error('Need a training window and at least one test draw');
  }
  const counts = Array(pool + 1).fill(0);
  const numbers = Array.from({length: pool}, (_, i) => i + 1);
  const hits = {hot: Array(7).fill(0), cold: Array(7).fill(0)};
  for (const draw of draws.slice(0, lookback)) {
    for (const number of draw.main) counts[number]++;
  }
  for (let i = lookback; i < draws.length; i++) {
    // Rank on [i - lookback, i) only. Both directions break ties by smaller number.
    for (const [strategy, sign] of [['hot', -1], ['cold', 1]]) {
      const ranked = numbers.toSorted((a, b) => sign * (counts[a] - counts[b]) || a - b);
      const matches = ranked.slice(0, 6).filter(n => draws[i].main.includes(n)).length;
      hits[strategy][matches]++;
    }
    for (const number of draws[i - lookback].main) counts[number]--;
    for (const number of draws[i].main) counts[number]++;
  }
  // Hypergeometric(pool, 6, 6) under independent uniform draws.
  const p = 6 / pool;
  const se = Math.sqrt(6 * p * (1 - p) * (pool - 6) / (pool - 1) / trials);
  return {lookback, trials, start: draws[lookback].date, hits, random: 6 * p, margin95: 1.96 * se};
}

export function summarize(game, draws, state) {
  const last = draws.at(-1);
  const sizes = [10, 30, 100, 500].filter(n => n < draws.length);
  sizes.push(draws.length);
  const windows = sizes.map(size => ({
    start: draws.at(-size).date,
    size,
    counts: statistics(draws, game.pool, size).map(row => row.count)
  }));
  return {pool: game.pool, latest: last.id, end: last.date, main: last.main, bonus: last.bonus,
    windows, test: backtest(draws, game.pool), source: sourceInfo(game, draws, state)};
}
