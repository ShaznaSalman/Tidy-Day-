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

