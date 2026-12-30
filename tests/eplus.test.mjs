import {bingo, guides} from '../src/game-rules.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {bingoOverlap, forecastFor, predict, compare, prepare, scored} from '../src/eplus.mjs';
import {games} from '../src/catalog.js';

function sample(game) {
  return Array.from({length:30}, (_, i) => ({
    id: String(100 - i).padStart(5, '0'),
    values: game.startsWith('max') ? ['000', '007'] : game === 'bingo18' ? [1,1,3] :
      Array.from({length:20}, (_, j) => j + 1),
  }));
}

for (const game of Object.keys(games)) {
  test(game + ' reproducible picks and valid domains', () => {
    for (let id = 101; id <= 105; id++) {
      const p = predict(game, String(id).padStart(6, '0'), sample(game));
      assert.deepEqual(p, predict(game, id, sample(game)));
      const result = compare(game, p, p);
      assert.equal(result.hits, result.count);
      if (game.startsWith('max')) {
        assert.equal(p.length, 2);
        assert.ok(p.every(n => /^\d{3}$/.test(n)));
      } else {
        const [size, max] = {
          power655: [7, 55], mega645: [6, 45], lotto535: [6, 35], keno: [10, 80], bingo18: [3, 6],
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
  const [row] = prepare('mega645', next, {}, at - 120000, sample('mega645'));
  const book = {[id]: row};
  assert.ok(!prepare('mega645', next, book, at - 90000, sample('mega645')).some(r => r.id === id));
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

test('recent frequency changes ranking and future results cannot enter the window', () => {
  const history = sample('mega645');
  for (const [i,d] of history.entries()) d.values = [1,2,3,4,5,i < 10 ? 45 : 6];
  assert.deepEqual(predict('mega645', 101, history, 'v4'), [1,2,3,4,5,45]);
  assert.throws(() => predict('mega645', 100, history));
  assert.throws(() => predict('mega645', 101, history.slice(1)));
  assert.deepEqual(predict('max3d', 101, sample('max3d')), ['000','007']);
});

test('show picks without a schedule, retain published picks, and advance only on results', () => {
  const history = sample('mega645');
  const first = forecastFor('mega645', history);
  assert.equal(first.id, '00101');
  assert.equal(first.picks.length, 6);
  assert.deepEqual(scored('mega645', history, {}), []);
  const record = {picks:[5,6,7,8,9,10], commit:'b'.repeat(40), published:1, earliest:2, through:'00100'};
  const ledger = {'00101':record};
  assert.equal(forecastFor('mega645', history, ledger).record, record);
  assert.equal(forecastFor('mega645', history, ledger, {id:'00101',at:2}).picks, record.picks);
  history.unshift({id:'00101', values:record.picks});
  assert.equal(forecastFor('mega645', history, ledger).id, '00102');
  assert.equal(forecastFor('mega645', history.slice(0, 1)), null);
});

test('fast games refresh the forecast window instead of repeating a batch', () => {
  for (const game of ['bingo18','keno']) {
    const history = sample(game);
    history.forEach(d => d.id = d.id.padStart(7,'0'));
    const next = {id:'0000101', at:100000};
    const rows = prepare(game,next,{},1,history);
    assert.equal(rows.length,1);
    const legacy = {...rows[0], through:'0000090', published:2, commit:'a'.repeat(40)};
    const ledger = {[next.id]:legacy};
    const result = forecastFor(game,history,ledger,next);
    assert.equal(result.through,'0000100');
    assert.equal(result.record,undefined);
    assert.equal(ledger[next.id],legacy);
  }
});

test('Bingo18 #0203370 and group boundaries', () => {
  assert.deepEqual(bingo([6,2,6]), {total:14,group:'Lớn'});
  for (const [n, group] of [[1,'Nhỏ'],[2,'Hòa'],[3,'Hòa'],[4,'Lớn']])
    assert.equal(bingo([4,4,n]).group,group);
  assert.equal(bingo([1,1,1]).total,3);
  assert.equal(bingo([6,6,6]).total,18);
  const history = sample('bingo18').map(d => ({...d,values:[6,2,6]}));
  assert.deepEqual(predict('bingo18',101,history),[2,6,6]);
  const result = compare('bingo18',[5,5,4],[6,2,6]);
  assert.equal(result.hits,0);
  assert.ok(result.sameTotal && result.sameGroup);
});

test('Keno counts all 20 results, including the last ten', () => {
  const values = Array.from({length:20},(_,i) => i+1);
  assert.equal(compare('keno',values.slice(10),values).hits,10);
  const history = sample('keno').map((d,i) => ({...d,values:[...values.slice(0,10).map(n=>n + i%5*10),...values.slice(10).map(n=>n+60)]}));
  assert.deepEqual(predict('keno',101,history),values.slice(10).map(n=>n+60));
});

test('Power ticket bonus differs from predicted bonus, Lotto uses a separate pool', () => {
  const power = compare('power655',[1,2,3,4,5,7,8],[1,2,3,4,5,6,7]);
  assert.ok(power.jackpot2 && !power.bonus);
  assert.equal(compare('power655',[1,2,3,4,5,9,7],[1,2,3,4,5,6,7]).jackpot2,false);
  assert.equal(compare('lotto535',[1,2,3,4,5,2],[1,2,3,4,5,2]).bonus,true);
});

test('Pro distinguishes reversed pairs, preserving zeros', () => {
  const pro = compare('max3dpro',['007','123'],['123','007']);
  assert.ok(pro.reversed && pro.hits === 0);
  assert.equal(compare('max3d',['007','123'],['123','007']).hits,2);
  const history = sample('max3dpro').map(d=>({...d,values:['900','007']}));
  assert.deepEqual(predict('max3dpro',101,history),['900','007']);
  assert.deepEqual(Object.keys(guides).sort(),Object.keys(games).sort());
});

test('Bingo18 distinguishes a shared total with the input from a score for the target', () => {
  const recent = '125 134 356 134 345 155 223 236 244 556 346 125 666 156 233 146 224 223 155 235 256 345 266 134 366 133 144 155 224 144'
    .split(' ').map((code, i) => ({
      id: String(203392 - i).padStart(7, '0'), values: code.split('').map(Number),
      date: '2026-12-30', time: '08:11',
    }));
  const legacy = {id:'0203393', through:'0203392', model:'decay-5-v4',
    picks:predict('bingo18', '0203393', recent, 'v4'), commit:'a'.repeat(40), published:1, earliest:2};
  const forecast = forecastFor('bingo18', recent, {[legacy.id]:legacy});
  assert.equal(forecast.through, '0203392');
  assert.equal(forecast.id, '0203393');
  assert.deepEqual(forecast.picks, [1,3,4]);
  assert.match(bingoOverlap(forecast.picks, recent[0]), /Khác bộ ba.*#0203392.*tổng 8/);
  assert.match(bingoOverlap(forecast.picks, recent[1]), /Cùng bộ ba.*#0203391/);
  assert.equal(bingoOverlap(forecast.picks, recent[2]), null);
  const record = {...forecast, commit:'a'.repeat(40), published:1, earliest:2};
  const ledger = {[record.id]:record};
  assert.deepEqual(scored('bingo18', recent, ledger), []);
  const target = {...recent[0], id:record.id, time:'08:17', values:[2,3,4]};
  const [row] = scored('bingo18', [target,...recent], ledger);
  assert.equal(row.id, record.id);
  assert.equal(row.hits, 2);
  assert.ok(!row.sameTotal && row.sameGroup);
  assert.deepEqual(scored('bingo18', [target], {[target.id]:{...record, through:target.id}}), []);
  assert.deepEqual(scored('bingo18', [target], {[target.id]:{...record, id:'0203392'}}), []);
  assert.equal(forecastFor('bingo18', [target,...recent], ledger).id, '0203394');
});
