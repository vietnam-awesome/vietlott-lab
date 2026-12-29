import test from 'node:test';
import assert from 'node:assert/strict';
import {drawTime, nextSlot} from '../src/schedule.js';

for (const [game, start, expected] of [
  ['bingo18','2026-12-29T23:31:56','2026-12-30T06:05:00'],
  ['bingo18','2026-12-29T06:05:00','2026-12-29T06:11:00'],
  ['bingo18','2026-12-29T21:52:59','2026-12-29T21:53:00'],
  ['bingo18','2026-12-31T21:53:00','2027-01-01T06:05:00'],
  ['keno','2026-12-29T06:08:01','2026-12-29T06:16:00'],
  ['keno','2026-12-29T21:52:00','2026-12-30T06:08:00'],
  ['lotto535','2026-12-29T13:00:00','2026-12-29T21:00:00'],
  ['lotto535','2026-12-29T21:00:00','2026-12-30T13:00:00'],
  ['mega645','2026-12-29T13:00:00','2026-12-30T18:00:00'],
  ['power655','2026-12-29T18:00:00','2026-12-31T18:00:00'],
  ['max3d','2026-12-29T18:00:00','2026-12-30T18:00:00'],
  ['max3dpro','2026-12-29T17:59:59','2026-12-29T18:00:00'],
]) {
  test(game + ' after ' + start, () => {
    const at = nextSlot(game, Date.parse(start + '+07:00'));
    assert.equal(at, Date.parse(expected + '+07:00'));
    assert.equal(drawTime(at),expected.slice(11,16) + ' ngày ' + expected.slice(8,10) + '/' + expected.slice(5,7));
  });
}
