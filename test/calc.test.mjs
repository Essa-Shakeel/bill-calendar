import { test } from 'node:test';
import assert from 'node:assert/strict';
import { occurrences, dailyBalances } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

test('biweekly from 2026-01-02 lands on Jan 2, 16 and 30', () => {
  assert.deepEqual(occurrences({ type: 'biweekly', start: '2026-01-02' }, 2026, 1), [2, 16, 30]);
});

test('biweekly starting in March has no February paydays', () => {
  assert.deepEqual(occurrences({ type: 'biweekly', start: '2026-03-10' }, 2026, 2), []);
  assert.deepEqual(occurrences({ type: 'biweekly', start: '2026-03-10' }, 2026, 3), [10, 24]);
});

test('monthly day 31 falls on Feb 28 in 2026, and stays on 31 in March', () => {
  assert.deepEqual(occurrences({ type: 'monthly', day: 31 }, 2026, 2), [28]);
  assert.deepEqual(occurrences({ type: 'monthly', day: 31 }, 2026, 3), [31]);
});

test('yearly bill on March 15 fires in March only', () => {
  const rule = { type: 'yearly', month: 3, day: 15 };
  assert.deepEqual(occurrences(rule, 2026, 3), [15]);
  assert.deepEqual(occurrences(rule, 2026, 2), []);
});

test('a $800 rent on the 1st with $500 opening balance goes negative on 14 days', () => {
  const r = dailyBalances(500, [
    { name: 'Rent', amount: 800, kind: 'bill', schedule: 'monthly', day: 1 },
    { name: 'Pay', amount: 1500, kind: 'income', schedule: 'monthly', day: 15 },
  ], 2026, 2);
  assert.equal(r.days.length, 28);
  assert.deepEqual(r.lowest, { day: 1, balance: -300 });
  assert.equal(r.negativeDays, 14);
  assert.equal(r.firstNegative, 1);
  near(r.days[13].balance, -300);
  near(r.days[14].balance, 1200);
  near(r.endBalance, 1200);
  near(r.totalIn, 1500);
  near(r.totalOut, 800);
});

test('empty month keeps the opening balance and never produces NaN', () => {
  const r = dailyBalances(0, [], 2026, 2);
  near(r.endBalance, 0);
  assert.equal(r.negativeDays, 0);
  assert.equal(r.firstNegative, null);
  assert.equal(Number.isNaN(r.lowest.balance), false);
});
