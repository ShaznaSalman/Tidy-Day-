/* When chores are due and whose turn it is. No page code here, so it is easy to test.
   Days are plain 'YYYY-MM-DD' strings in the person's own time zone. */
const pad = n => String(n).padStart(2, '0');
export const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dayOf(new Date());
const num = day => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) };
const str = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (day, n) => str(num(day) + n);
export const diffDays = (a, b) => num(b) - num(a);
export const weekday = day => (num(day) + 3) % 7;              /* 0 = Monday … 6 = Sunday */
export const monday = day => addDays(day, -weekday(day));
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const nice = day => `${+day.slice(8)} ${MONTHS[+day.slice(5, 7) - 1]}`;
export const niceShort = day => `${+day.slice(8)} ${MONTHS[+day.slice(5, 7) - 1].slice(0, 3)}`;

/* rep: {t:'once'} | {t:'days',n} | {t:'week',n,days:[0-6]} | {t:'month',day} */
export function isDue(c, day) {
  if (c.paused || day < c.start) return false;
  const r = c.rep, n = Math.max(1, r.n || 1);
  if (r.t === 'once') return day === c.start;
  if (r.t === 'days') return diffDays(c.start, day) % n === 0;
  if (r.t === 'week') return r.days.includes(weekday(day)) && (diffDays(monday(c.start), monday(day)) / 7) % n === 0;
  if (r.t === 'month') { const [y, m, d] = day.split('-').map(Number); return d === Math.min(r.day, new Date(Date.UTC(y, m, 0)).getUTCDate()) }
  return false;
}

/* whose turn it is on a due day: null means anyone. people = ids that still exist */
export function whoFor(c, day, people) {
  const who = (c.who || []).filter(id => people.includes(id));
  if (who.length < 2) return who[0] || null;
  let turn = 0;
  for (let d = c.start; d < day; d = addDays(d, 1)) if (isDue(c, d)) turn++;
  return who[turn % who.length];
}

/* the newest due day before today that nobody ticked; null if there is none or it's due again today */
export function leftover(c, now, isTicked) {
  if (c.paused || isDue(c, now)) return null;
  if (c.rep.t === 'once') return c.start < now && !isTicked(c.start) ? c.start : null;
  for (let d = addDays(now, -1), i = 0; d >= c.start && i < 45; d = addDays(d, -1), i++) if (isDue(c, d)) return isTicked(d) ? null : d;
  return null;
}
export function nextDue(c, from) {
  if (c.rep.t === 'once') return !c.paused && c.start >= from ? c.start : null;
  let d = from < c.start ? c.start : from;
  for (let i = 0; i < 800; i++, d = addDays(d, 1)) if (isDue(c, d)) return d;
  return null;
}
export function repText(c) {
  const r = c.rep, n = r.n || 1;
  if (r.t === 'once') return 'Once, ' + niceShort(c.start);
  if (r.t === 'days') return n === 1 ? 'Every day' : `Every ${n} days`;
  if (r.t === 'month') return `Monthly, on day ${r.day}`;
  const d = [...r.days].sort();
  const on = d.length === 7 ? 'every day' : d.join() === '0,1,2,3,4' ? 'weekdays' : d.join() === '5,6' ? 'weekends' : d.length === 1 ? DAYS[d[0]] : d.map(i => DAYS[i].slice(0, 3)).join(', ');
  return n === 1 ? d.length === 1 ? 'Every ' + on : on[0].toUpperCase() + on.slice(1) : `Every ${n} weeks: ${on}`;
}
