import test from 'node:test';
import assert from 'node:assert/strict';
import {benchmark} from '../src/benchmark.mjs';
import {candidates, predict} from '../src/eplus.mjs';
import {games} from '../src/catalog.js';

// Fixed, independent synthetic draws. Keep these checks independent of daily CSV refreshes.
function fixture(game) {
  let state = 20261230;
  const next = size => Math.floor(((state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 2 ** 32) * size);
  return Array.from({length: 130}, (_, index) => {
    const id = String(index + 1).padStart(7, '0');
    if (game === 'bingo18') return {id, values: Array.from({length: 3}, () => next(6) + 1)};
    if (game.startsWith('max'))
      return {id, values: Array.from({length: 2}, () => String(next(1000)).padStart(3, '0'))};
    const [size, count] = {power655:[55,7], mega645:[45,6], lotto535:[35,5], keno:[80,20]}[game];
    const pool = Array.from({length:size}, (_, i) => i + 1);
    const values = Array.from({length:count}, () => pool.splice(next(pool.length), 1)[0]);
    if (game === 'lotto535') values.push(next(12) + 1);
    return {id, values};
  });
}

for (const game of Object.keys(games)) {
  test(game + ' limits recent-draw bias independently of target scoring', () => {
    const draws = fixture(game);
    const {n, rows, overlap} = benchmark(game, draws);
    assert.equal(n, 100);
    assert.ok(overlap.v5.hits < overlap.v4.hits * 0.8);
    assert.ok(overlap.v5.full <= (game === 'bingo18' ? 15 : 2));
    if (game === 'power655' || game === 'lotto535') assert.ok(overlap.v5.bonus < overlap.v4.bonus);
    assert.equal(rows.v5.count, rows.v4.count);
    assert.equal(rows.v5.count, rows.v3.count);
    const target = draws.pop();
    const history = draws.slice(-30).reverse();
    const top = candidates(game, target.id, history);
    assert.deepEqual(top[0].picks, predict(game, target.id, history, 'v5'));
    assert.throws(() => predict(game, target.id, [target, ...history]));
    assert.deepEqual(candidates(game, target.id, [...history, draws[0]]), top);
    const before = benchmark(game, [...draws, target], 1);
    const values = [...top[0].picks];
    if (game === "keno") {
      for (let n = 1; values.length < 20; n++) if (!values.includes(n)) values.push(n);
    }
    const after = benchmark(game, [...draws, {...target, values}], 1);
    assert.deepEqual(before.overlap, after.overlap);
    assert.equal(after.rows.v5.full, 1);
  });
}
