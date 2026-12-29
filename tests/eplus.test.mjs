import test from 'node:test';
import assert from 'node:assert/strict';
import {predict, compare} from '../src/eplus.mjs';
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
