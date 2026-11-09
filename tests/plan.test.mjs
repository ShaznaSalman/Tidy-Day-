import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/plan.js';
const list = (c, from, n) => Array.from({ length: n }, (_, i) => P.addDays(from, i)).filter(d => P.isDue(c, d));

test('weekdays start on Monday, across months and leap years', () => {
  assert.equal(P.weekday('2026-12-18'), 4); assert.equal(P.monday('2027-01-03'), '2026-12-28'); assert.equal(P.addDays('2028-02-28', 1), '2028-02-29');
});
test('each kind of repeat falls on the right days', () => {
  assert.deepEqual(list({ start: '2026-12-18', rep: { t: 'once' } }, '2026-12-10', 20), ['2026-12-18']);
  assert.deepEqual(list({ start: '2026-12-18', rep: { t: 'days', n: 3 } }, '2026-12-15', 10), ['2026-12-18', '2026-12-21', '2026-12-24']);
  assert.deepEqual(list({ start: '2026-12-18', rep: { t: 'week', n: 1, days: [0, 4] } }, '2026-12-14', 14), ['2026-12-18', '2026-12-21', '2026-12-25']);
  assert.deepEqual(list({ start: '2026-12-18', rep: { t: 'week', n: 2, days: [0] } }, '2026-12-14', 28), ['2026-12-28']);
});
test('monthly on the 31st uses the last day of shorter months', () => {
  assert.deepEqual(list({ start: '2027-01-01', rep: { t: 'month', day: 31 } }, '2027-01-01', 100), ['2027-01-31', '2027-02-28', '2027-03-31']);
});
test('people take turns in order, and someone who was removed is passed over', () => {
  const c = { start: '2026-12-14', rep: { t: 'week', n: 1, days: [0, 3] }, who: ['a', 'b', 'c'] };
  assert.deepEqual(['2026-12-14', '2026-12-17', '2026-12-21', '2026-12-24'].map(d => P.whoFor(c, d, ['a', 'b', 'c'])), ['a', 'b', 'c', 'a']);
  assert.deepEqual(['2026-12-14', '2026-12-17', '2026-12-21'].map(d => P.whoFor(c, d, ['a', 'c'])), ['a', 'c', 'a']);
  assert.equal(P.whoFor({ ...c, who: [] }, '2026-12-14', ['a']), null);
});
test('a missed chore is left over once, and not when it is due again today', () => {
  const c = { start: '2026-12-01', rep: { t: 'week', n: 1, days: [1] } };
  assert.equal(P.leftover(c, '2026-12-18', () => false), '2026-12-15');
  assert.equal(P.leftover(c, '2026-12-18', d => d === '2026-12-15'), null);
  assert.equal(P.leftover(c, '2026-12-22', () => false), null);
  assert.equal(P.leftover({ start: '2026-12-01', rep: { t: 'days', n: 1 } }, '2026-12-18', () => false), null);
  assert.equal(P.leftover({ start: '2026-01-01', rep: { t: 'once' } }, '2026-12-18', () => false), '2026-01-01');
  assert.equal(P.leftover({ ...c, paused: true }, '2026-12-18', () => false), null);
});
