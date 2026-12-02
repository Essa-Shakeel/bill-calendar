// Bill calendar math: which day each bill or paycheque lands on, and the balance day by day.
// No DOM access: unit-tested in Node.
import { addDays, daysBetween, parseDate, round2 } from './fin.js';

/** Last day of a month. month is 1-12; Date.UTC day 0 is the last day of the month before. */
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Day-of-month numbers in year/month (1-12) on which a rule fires.
 * monthly: day D (day 31 falls on the last day of shorter months).
 * biweekly: every 14 days from the start date, never before it.
 * yearly: the month and day of the given date, every year.
 */
export function occurrences(rule, year, month) {
  if (!rule) return [];
  const last = lastDay(year, month);
  if (rule.type === 'monthly') {
    const d = Math.min(Math.max(Math.round(Number(rule.day) || 1), 1), 31);
    return [Math.min(d, last)];
  }
  if (rule.type === 'yearly') {
    if (Number(rule.month) !== month) return [];
    return [Math.min(Math.max(Math.round(Number(rule.day) || 1), 1), last)];
  }
  if (rule.type === 'biweekly') {
    if (!ISO.test(rule.start || '')) return [];
    const start = parseDate(rule.start);
    const first = new Date(Date.UTC(year, month - 1, 1));
    // Jump straight to the first payday on or after the 1st of the month.
    const n = Math.max(0, Math.ceil(daysBetween(start, first) / 14));
    const out = [];
    for (let x = addDays(start, 14 * n); x.getUTCMonth() === month - 1 && x.getUTCFullYear() === year; x = addDays(x, 14)) {
      out.push(x.getUTCDate());
    }
    return out;
  }
  return [];
}

/** Turns a form row into a rule. Uses `day` for monthly and `date` for biweekly and yearly. */
export function ruleFrom(item) {
  if (item.schedule === 'biweekly') return { type: 'biweekly', start: item.date };
  if (item.schedule === 'yearly') {
    if (!ISO.test(item.date || '')) return null;
    const d = parseDate(item.date);
    return { type: 'yearly', month: d.getUTCMonth() + 1, day: d.getUTCDate() };
  }
  return { type: 'monthly', day: item.day };
}

/**
 * Day-by-day balance for one month.
 * items: [{ name, amount, kind: 'income' | 'bill', schedule, day, date }]
 * start: balance at the start of day 1. Each day's balance is the end-of-day balance.
 */
export function dailyBalances(start, items, year, month) {
  const last = lastDay(year, month);
  const days = Array.from({ length: last }, (_, i) => ({ day: i + 1, inflow: 0, outflow: 0, items: [], balance: 0 }));
  for (const it of items || []) {
    const amount = Math.max(0, Number(it.amount) || 0);
    if (!amount) continue;
    const name = String(it.name ?? '').trim() || 'Untitled';
    for (const d of occurrences(ruleFrom(it), year, month)) {
      const day = days[d - 1];
      if (it.kind === 'income') day.inflow = round2(day.inflow + amount);
      else day.outflow = round2(day.outflow + amount);
      day.items.push({ name, amount, kind: it.kind === 'income' ? 'income' : 'bill' });
    }
  }
  let bal = Number(start) || 0;
  for (const d of days) {
    bal = round2(bal + d.inflow - d.outflow);
    d.balance = bal;
  }
  const lowest = days.reduce((m, d) => (d.balance < m.balance ? d : m), days[0]);
  return {
    days,
    lowest: { day: lowest.day, balance: lowest.balance },
    negativeDays: days.filter((d) => d.balance < 0).length,
    firstNegative: (days.find((d) => d.balance < 0) || {}).day ?? null,
    endBalance: days[last - 1].balance,
    totalIn: round2(days.reduce((t, d) => t + d.inflow, 0)),
    totalOut: round2(days.reduce((t, d) => t + d.outflow, 0)),
  };
}
