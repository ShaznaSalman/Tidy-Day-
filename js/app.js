/* Tidy Day: the pages and everything you can click. */
import { createStore } from './store.js';
import { createSync } from './sync.js';
import { cloud } from './cloud.js';
import * as P from './plan.js';
import { art, artName, ARTS, buddy, BUDDIES, DECO, shine, dust } from './art.js';
import { ROOMS, COLORS, SIZES, ideaToChore } from './ideas.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = createStore(localStorage);
const sync = createSync({ store, cloud, onStatus: () => { drawTop(); if (view() === 'home') draw() } });
const ui = { who: 'all', week: 0, room: 'all', setup: null, ideas: false, mail: '', busy: false };
const color = c => COLORS.includes(c) ? c : COLORS[0];

/* ---------- reading the list ---------- */
const members = () => store.all('member').sort((a, b) => (a.at || 0) - (b.at || 0));
const rooms = () => store.all('room').sort((a, b) => (a.at || 0) - (b.at || 0));
const chores = () => store.all('chore').filter(c => c.rep && c.start).sort((a, b) => a.title.localeCompare(b.title));
const doneId = (c, day) => `d_${c.id}_${day}`;
const doneOf = (c, day) => store.get(doneId(c, day));
const me = () => store.get(store.me) || null;
/* everything on one day: [{c, day, who, done, late}] */
function jobs(day, ids = members().map(m => m.id)) {
  return chores().filter(c => P.isDue(c, day)).map(c => ({ c, day, who: P.whoFor(c, day, ids), done: doneOf(c, day) }));
}
function leftovers(now, ids = members().map(m => m.id)) {
  const out = [];
  for (const c of chores()) {
    const day = P.leftover(c, now, d => !!doneOf(c, d));
    if (day) out.push({ c, day, who: P.whoFor(c, day, ids), done: null, late: true });
  }
  /* late ones ticked today stay visible for the rest of the day */
  for (const d of store.all('done')) if (d.day < now && P.dayOf(new Date(d.at)) === now) { const c = store.get(d.chore); if (c) out.push({ c, day: d.day, who: P.whoFor(c, d.day, ids), done: d, late: true }) }
  return out;
}
const starsFor = (id, from, to) => store.all('done').filter(d => d.by === id && !d.skip).filter(d => { const x = P.dayOf(new Date(d.at)); return (!from || x >= from) && (!to || x <= to) }).reduce((n, d) => n + (d.stars || 0), 0);
const purse = id => starsFor(id) - store.all('claim').filter(c => c.by === id).reduce((n, c) => n + (c.cost || 0), 0);
const face = (m, cls = '') => m ? `<span class="face ${cls}" style="--c:${color(m.color)}">${buddy(m.buddy)}</span>` : `<span class="face anyone ${cls}">?</span>`;
const roomName = id => store.get(id)?.name || 'Anywhere';
const starsOf = c => (SIZES[c.size] || SIZES[1])[1];
const star = '<svg class="star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.5 5.4 5.9.7-4.4 4 1.2 5.9L10 14.6l-5.2 2.9L6 11.600 1.600 7.600l5.900-.7z"/></svg>';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- changing the list ---------- */
function tick(id, day, by) {
  const c = store.get(id); if (!c || day > P.today()) return;
  by ||= P.whoFor(c, day, members().map(m => m.id)) || me()?.id || members()[0]?.id;
  store.put('done', { id: doneId(c, day), chore: c.id, title: c.title, art: c.art, day, by, at: Date.now(), stars: starsOf(c) });
  const all = members(), m = store.get(by);
  toast(`<b>${esc(c.title)}</b> done. ${starsOf(c)} stars for ${esc(m?.name || 'you')}.`, [
    ...(all.length > 1 ? [['Someone else did it', () => whoDid(c, day)]] : []), ['Undo', () => store.del(doneId(c, day))]]);
}
function whoDid(c, day) {
  open(`Who did it?`, `<p class="sub">${esc(c.title)}</p><div class="pickface">${members().map(m => `<button data-act="credit" data-id="${c.id}" data-day="${day}" data-by="${m.id}">${face(m, 'big')}<span>${esc(m.name)}</span></button>`).join('')}</div>`);
}
function removeChore(id) {
  const c = store.get(id); store.del(id); shut();
  const { id: _, ...data } = c; toast(`<b>${esc(c.title)}</b> removed.`, [['Undo', () => store.put('chore', { ...data, id })]]);
}

