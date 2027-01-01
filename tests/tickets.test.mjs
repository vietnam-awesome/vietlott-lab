import {test} from 'node:test';
import assert from 'node:assert/strict';
import {awards, checkTicket} from '../src/tickets.mjs';

const power = s => checkTicket('power655',s,[9,12,23,32,51,54,39]);
test('Power separates the special ball from regular matches', () => {
  const a = power('01 02 03 39 04 05');
  assert.equal(a.marks[3],'bonus');
  assert.equal(a.amount,0);
  assert.equal(power('01 02 03 04 05 06').amount,0);
  assert.equal(power('09 12 39 01 02 03').amount,0);
  assert.equal(power('09 12 23 39 01 02').amount,50000);
  assert.equal(power('09 12 23 32 39 02').amount,500000);
  assert.equal(power('09 12 23 32 51 02').amount,40000000);
  assert.deepEqual(power('09 12 23 32 51 39').prizes,['Jackpot 2']);
  assert.equal(power('54 51 32 23 12 09').amount,null);
});
test('Mega and Lotto match separate pools', () => {
  const d = [1,2,3,4,5,6];
  assert.equal(checkTicket('mega645','1 2 3 7 8 9',d).amount,30000);
  const lotto = s => checkTicket('lotto535',s,[1,2,3,4,5,1]);
  assert.equal(lotto('6 7 8 9 10 + 01').amount,10000);
  assert.equal(lotto('1 2 3 4 7 + 01').amount,5000000);
  assert.equal(lotto('1 2 3 4 5 + 01').amount,null);
  assert.equal(lotto('1 2 3 4 5 + 02').amount,10000000);
});
test('Keno zero hits and matching tiers', () => {
  const draw = Array.from({length:20},(_,i)=>i+1);
  for (const [name,value] of awards.keno) {
    const [count,hits] = name.match(/\d+/g).map(Number);
    const line = Array.from({length:count},(_,i)=>i<hits ? i+1 : i+30).join(' ');
    assert.equal(checkTicket('keno',line,draw).amount,value*1000);
  }
  assert.equal(checkTicket('keno','21 22 23',draw).amount,0);
});
test('Bingo counts repeated faces and exact totals', () => {
  const bingo = s => checkTicket('bingo18',s,[4,4,4]).amount;
  for (const [s,n] of [['số 4',30],['đôi 4',75],['ba 4',1200],['ba bất kỳ',200],
    ['lớn',15],['hòa',0],['tổng 12',47],['tổng 9',0]]) assert.equal(bingo(s),1000*n);
});
test('Max preserves order, leading zeros and multiple hits', () => {
  const d = Array.from({length:20},(_,i)=>String(i).padStart(3,'0'));
  const pro = line => checkTicket('max3dpro',line,d);
  assert.equal(pro('000 001').amount,2000000000);
  assert.equal(pro('001 000').amount,400000000);
  assert.equal(pro('002 005').amount,30000000);
  assert.equal(pro('002 006').amount,1000000);
  assert.equal(pro('006 999').amount,40000);
  d[19]='000';
  assert.equal(checkTicket('max3d','000',d).amount,1100000);
  assert.equal(pro('000 001').amount,null);
  assert.throws(()=>checkTicket('max3d','000',d.slice(0,2)));
});
test('Reject incomplete, repeated and out-of-range picks', () => {
  for (const s of ['1 2 3','1 2 3 4 5 56','1 2 3 4 5 05','1 2 3 4 5 + 6','1 2 3 4 5 x'])
    assert.throws(()=>power(s));
  assert.throws(()=>checkTicket('lotto535','1 2 3 4 5 13',[1,2,3,4,5,1]));
  assert.throws(()=>checkTicket('bingo18','đôi 7',[1,1,2]));
});
