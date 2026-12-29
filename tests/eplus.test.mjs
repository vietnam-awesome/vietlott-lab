import test from 'node:test';
import assert from 'node:assert/strict';
import {predict, compare, prepare, scored} from '../src/eplus.mjs';
import {games} from '../src/catalog.js';

for (const game of Object.keys(games)) {
  test(game + ' reproducible picks and valid domains', () => {
    for (let id = 1; id <= 500; id++) {
      const p = predict(game, String(id).padStart(6, '0'));
      assert.deepEqual(p, predict(game, id));
      const result = compare(game, p, p);
      assert.equal(result.hits, result.count);
      if (game.startsWith('max')) {
        assert.equal(p.length, 2);
        assert.ok(p.every(n => /^\d{3}$/.test(n)));
      } else {
        const [size, max] = {
          power655: [7, 55], mega645: [6, 45], lotto535: [6, 35], keno: [20, 80], bingo18: [3, 6],
        }[game];
        assert.equal(p.length, size);
        assert.ok(p.every(n => Number.isInteger(n) && n >= 1 && n <= max));
        if (game === 'lotto535') assert.ok(p.pop() <= 12);
        if (game !== 'bingo18') assert.equal(new Set(p).size, p.length);
      }
    }
  });
}

test('separate bonus, repeated faces and prize tiers', () => {
  assert.deepEqual(compare('lotto535', [1,2,3,4,5,6], [6,5,4,3,2,1]), {hits:4,count:5,bonus:false});
  assert.equal(compare('power655', [1,2,3,4,5,6,7], [6,5,4,3,2,1,7]).bonus, true);
  assert.equal(compare('bingo18', [2,2,2], [1,2,1]).hits, 1);
  assert.equal(compare('max3d', ['007','123'], ['222','007','123']).hits, 1);
});

test('freeze forecasts before the draw and score stored picks only', () => {
  const at = Date.parse('2026-12-30T18:00:00+07:00');
  const id = '01234';
  const next = {id, at};
  assert.deepEqual(prepare('mega645', next, {}, at), []);
  assert.deepEqual(prepare('mega645', null, {}, at), []);
  const [row] = prepare('mega645', next, {}, at - 120000);
  const book = {[id]: row};
  assert.ok(!prepare('mega645', next, book, at - 90000).some(r => r.id === id));
  const draw = {id, date:'2026-12-30', time:'18:00', values:[1,2,3,4,5,6]};
  const check = () => scored('mega645', [draw], book);
  assert.deepEqual(scored('mega645', [draw], {}), []);
  assert.deepEqual(check(), []);
  row.commit = 'a'.repeat(40);
  row.published = at;
  assert.deepEqual(check(), []);
  row.published = at - 1000;
  row.picks = [1,2,3,4,5,6];
  assert.equal(check()[0].hits, 6);
  draw.time = '17:59';
  assert.deepEqual(check(), []);
  delete draw.time;
  assert.deepEqual(check(), []);
  row.published = at - 86400000;
  assert.equal(check().length, 1);
});
