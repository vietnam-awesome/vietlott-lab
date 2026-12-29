import test from 'node:test';
import assert from 'node:assert/strict';
import {siteRoot, describe} from '../scripts/discovery.js';
import {analyze} from '../src/analysis.js';

function example(key, values, source = {}) {
  const draws = values.map((numbers, i) => ({
    id: String(i * 2 + 1).padStart(5, '0'),
    date: '2026-03-01',
    day: 1,
    values: numbers,
  }));
  return describe(key, {...analyze(key, draws), source}, siteRoot('https://example.org/lab'));
}

test('Canonical URLs support a deployment prefix and reject unsafe or ambiguous roots', () => {
  assert.equal(siteRoot(), 'https://vietlott.eplus.dev/');
  assert.equal(siteRoot('https://example.org/lab'), 'https://example.org/lab/');
  for (const url of [
    'http://example.org',
    'https://user@example.org/',
    'https://example.org/?ref=1',
    'https://example.org/#analysis',
    'javascript:alert(1)',
  ])
    assert.throws(() => siteRoot(url));
});

test('Answers preserve the bonus, tied counts, coverage gaps and source status', () => {
  const p = example('lotto535', [
    [1, 2, 3, 4, 5, 1],
    [1, 2, 6, 7, 8, 2],
  ]);
  assert.equal(p.data.url, 'https://example.org/lab/lotto-5-35.html');
  assert.equal(p.data.source, 'reference');
  assert.equal(p.data.missing, 1);
  assert.match(p.questions[0][1], /01 02 06 07 08 · Đặc biệt 02.*dự phòng/);
  assert.match(p.questions[1][1], /01, 02 cùng xuất hiện 2 lần/);
  assert.match(p.coverage, /Thiếu 1 mã kỳ/);
});

test('Max 3D keeps leading zeroes, prize boundaries and partial confirmation', () => {
  const values = Array.from({length: 20}, (_, i) => String(i).padStart(3, '0'));
  const p = example('max3dpro', [values], {pair: true});
  assert.equal(p.data.source, 'partial');
  assert.equal(
    p.recent[0].text,
    'Đặc biệt 000 001 · Nhất 002 003 004 005 · Nhì 006 007 008 009 010 011 · Ba 012 013 014 015 016 017 018 019',
  );
  assert.deepEqual(
    p.ranked.map((r) => r.label),
    ['000', '001'],
  );
});

test('Bingo18 ranks sums within the last 100 records', () => {
  const p = example('bingo18', [[6, 6, 6], ...Array(100).fill([1, 1, 2])], {official: true, matched: true});
  assert.equal(p.recent[0].text, '1 + 1 + 2 = 4 · Nhỏ');
  assert.deepEqual(p.ranked, [{number: 4, count: 100, label: '04'}]);
  assert.equal(p.data.draws, 101);
});
