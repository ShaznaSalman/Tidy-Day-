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

test('chores can come round each season or once a year', () => {
  const season = { start: '2026-03-15', rep: { t: 'month', day: 15, n: 3 } }, year = { start: '2026-01-31', rep: { t: 'month', day: 31, n: 12 } };
  assert.deepEqual(list(season, '2026-03-01', 300), ['2026-03-15', '2026-06-15', '2026-09-15', '2026-12-15']);
  assert.deepEqual(list(year, '2026-01-01', 800), ['2026-01-31', '2027-01-31', '2028-01-31']);
  assert.equal(P.repText(season), 'Each season, on day 15'); assert.equal(P.repText(year), 'Once a year, 31 January');
  assert.equal(P.repText({ start: '2026-01-01', rep: { t: 'month', day: 4 } }), 'Monthly, on day 4', 'older chores without n are monthly');
});
test('someone away gets no turns, and the others share them', () => {
  const ana = { id: 'a', away: { from: '2026-12-21', to: '2026-12-23' } }, ben = { id: 'b' };
  assert.equal(P.isAway(ana, '2026-12-20'), false); assert.equal(P.isAway(ana, '2026-12-22'), true); assert.equal(P.isAway(ana, '2026-12-24'), false);
  assert.equal(P.awayNow(ana, '2026-12-19'), true, 'a trip that is coming up shows too');
  const c = { start: '2026-12-21', rep: { t: 'days', n: 1 }, who: ['a', 'b'] };
  const here = d => [ana, ben].filter(m => !P.isAway(m, d)).map(m => m.id);
  assert.deepEqual(['2026-12-21', '2026-12-22', '2026-12-23'].map(d => P.whoFor(c, d, here(d))), ['b', 'b', 'b']);
});
test('fair shares count effort, and someone away has a smaller share', () => {
  const people = [{ id: 'a' }, { id: 'b', away: { from: '2026-12-14', to: '2026-12-20' } }, { id: 'c' }];
  const done = [{ by: 'a', day: '2026-12-15', stars: 20 }, { by: 'c', day: '2026-12-16', stars: 5 }, { by: 'c', day: '2026-12-16', stars: 5, skip: true }];
  const { total, rows } = P.fairShare(people, done, '2026-12-14', '2026-12-20');
  assert.equal(total, 25);
  assert.deepEqual(rows.map(r => [r.id, r.got, r.share, r.fair]), [['a', 20, .8, .5], ['b', 0, 0, 0], ['c', 5, .2, .5]]);
});
