// UI wiring for Bill Calendar.
import { $, h, money, readForm, onInput, kpis, rowEditor, ready } from './ui.js';
import { lineChart } from './chart.js';
import { dailyBalances } from './calc.js';

const SCHEDULES = [['monthly', 'Monthly on day'], ['biweekly', 'Every 2 weeks from'], ['yearly', 'Yearly on']];
const COLUMNS = [
  { key: 'name', label: 'Name', type: 'text', placeholder: 'e.g. Rent' },
  { key: 'amount', label: 'Amount', type: 'number', min: 0 },
  { key: 'schedule', label: 'Schedule', type: 'select', options: SCHEDULES },
  { key: 'day', label: 'Day', type: 'number', min: 1 },
  { key: 'date', label: 'Date', type: 'date' },
];
const INCOME = [
  { name: 'Payroll (Maple & Pine Dental)', amount: 1462.85, schedule: 'biweekly', day: 1, date: '2026-12-04' },
  { name: 'Canada Child Benefit', amount: 412.5, schedule: 'monthly', day: 20, date: '' },
];
const BILLS = [
  { name: 'Rent', amount: 1150, schedule: 'monthly', day: 1, date: '' },
  { name: 'Netflix', amount: 18.99, schedule: 'monthly', day: 3, date: '' },
  { name: 'Wealthsimple TFSA', amount: 250, schedule: 'monthly', day: 5, date: '' },
  { name: 'Rogers phone and internet', amount: 96.45, schedule: 'monthly', day: 9, date: '' },
  { name: 'Enbridge gas', amount: 84.12, schedule: 'monthly', day: 17, date: '' },
  { name: 'Hydro One', amount: 143.68, schedule: 'monthly', day: 22, date: '' },
  { name: 'TD Visa payment', amount: 187.45, schedule: 'monthly', day: 31, date: '' },
  { name: 'Home insurance (Intact)', amount: 912, schedule: 'yearly', day: 18, date: '2026-12-18' },
];
const blank = { name: '', amount: 0, schedule: 'monthly', day: 1, date: '' };

const incomeEd = rowEditor($('#income'), { columns: COLUMNS, rows: INCOME, blank, addLabel: '+ Add income', onChange: () => render() });
const billEd = rowEditor($('#bills'), { columns: COLUMNS, rows: BILLS, blank, addLabel: '+ Add bill', onChange: () => render() });

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function render() {
  const f = readForm($('#inputs'));
  const ym = /^\d{4}-\d{2}$/.test(f.month) ? f.month : new Date().toISOString().slice(0, 7);
  const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
  const items = [
    ...incomeEd.get().map((x) => ({ ...x, kind: 'income' })),
    ...billEd.get().map((x) => ({ ...x, kind: 'bill' })),
  ];
  const r = dailyBalances(f.start, items, y, m);
  const dayName = (d) => new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

  kpis($('#kpis'), [
    { label: `Lowest point, day ${r.lowest.day}`, value: money(r.lowest.balance), tone: r.lowest.balance < 0 ? 'bad' : 'main' },
    { label: 'Money in', value: money(r.totalIn), tone: 'good' },
    { label: 'Money out', value: money(r.totalOut) },
    { label: 'Balance on the last day', value: money(r.endBalance) },
  ]);

  $('#verdict').className = r.negativeDays ? 'note bad' : 'note';
  $('#verdict').textContent = r.negativeDays
    ? `The balance goes below zero on ${r.negativeDays} day${r.negativeDays > 1 ? 's' : ''}, starting ${dayName(r.firstNegative)}. Move a paycheque earlier or a bill later.`
    : `Nothing goes below zero. The tightest day is ${dayName(r.lowest.day)}, with ${money(r.lowest.balance)} left.`;

  // Weeks start on Monday, so pad the first week with empty cells.
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...r.days].map((d) => {
    if (!d) return h('div');
    const low = d.day === r.lowest.day;
    return h('div', { style: `min-height:72px;border:1px solid ${low ? 'var(--accent)' : 'var(--line)'};border-radius:6px;padding:4px;overflow:hidden;${d.balance < 0 ? 'color:#b91c1c' : ''}` },
      h('b', { text: String(d.day) }),
      d.items.map((it) => h('div', { style: 'font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: `${it.kind === 'income' ? '+' : '-'} ${it.name}` })),
      h('div', { style: 'font-size:12px;font-weight:600', text: money(d.balance, 0) }));
  });
  $('#cal').replaceChildren(
    h('div', { style: 'display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px' },
      WEEK.map((w) => h('div', { style: 'font-size:12px;color:var(--muted);text-align:center', text: w })), cells));

  lineChart($('#chart'), {
    labels: r.days.map((d) => d.day),
    series: [{ name: 'Balance', data: r.days.map((d) => d.balance) }],
    y: (v) => money(v, 0),
  });
}

onInput($('#inputs'), render);
render();
ready();
