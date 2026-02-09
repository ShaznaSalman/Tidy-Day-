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

/* ---------- small pieces ---------- */
function card(j) {
  const { c, day, who, done, late } = j, m = store.get(done?.by || who), doneNow = !!done;
  return `<article class="chore ${doneNow ? 'done' : ''} ${done?.skip ? 'skipped' : ''} ${late && !doneNow ? 'late' : ''}">
    <button class="pic" data-act="edit" data-id="${c.id}" aria-label="Open ${esc(c.title)}">${art(c.art)}${doneNow && !done.skip ? shine : ''}</button>
    <div class="txt"><h3>${esc(c.title)}</h3>
      <p>${esc(roomName(c.room))}${late ? ` · from ${P.DAYS[P.weekday(day)]}${P.diffDays(day, P.today()) > 6 ? ', ' + P.niceShort(day) : ''}` : ''}</p>
      <p class="by">${face(m, 'tiny')} ${done?.skip ? 'Skipped this time' : doneNow ? `${esc(m?.name || 'Someone')} did it` : esc(m?.name || 'Anyone')}${!doneNow ? ` <span class="st">${star}${starsOf(c)}</span>` : ''}</p></div>
    <div class="acts"><button class="tick" data-act="${doneNow ? 'untick' : 'tick'}" data-id="${c.id}" data-day="${day}" data-k="t${c.id}${day}" aria-pressed="${doneNow}" aria-label="${doneNow ? 'Not done after all' : 'Done'}: ${esc(c.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L20 7"/></svg></button>
      ${doneNow ? '' : `<button class="skip" data-act="skip" data-id="${c.id}" data-day="${day}" aria-label="Skip ${esc(c.title)} this time">Skip</button>`}</div>
  </article>`;
}
/* the big picture: today's chores scattered round the words, dusty until they're done */
const SLOTS = [[2, 4, -12], [15, 0, 8], [27, 7, -4], [5, 52, 6], [18, 47, -7], [30, 56, 5], [88, 3, 9], [75, 0, -6], [63, 7, 5], [85, 51, -8], [72, 48, 6], [60, 57, -4]];
const ORDER = [1, 7, 4, 10, 0, 6, 3, 9, 2, 8, 5, 11];
const BITS = [['sprig', 11.5, 38, 34], ['dots', 1, 41, 26], ['flower', 25.500, 1, 26], ['dotsm', 27, 45, 26], ['leaves', 14, 88, 30], ['rays', 25, 34, 28], ['daisy', 37, 8, 24], ['flower', 95, 44, 26], ['sprig', 83.500, 38, 34], ['dotsm', 71, 40, 26], ['dots', 84, 2, 26], ['leaves', 82, 86, 30], ['daisy', 58, 5, 22], ['rays', 72.500, 2, 26], ['dotsm', 1, 90, 22], ['dots', 96, 90, 24]];
function hero(list) {
  const doneN = list.filter(j => j.done).length, n = list.length, now = P.today();
  const arts = []; for (const j of list) { const x = arts.find(a => a[0] === j.c.art); if (x) x[1] &&= !!j.done; else arts.push([j.c.art, !!j.done]) }
  const real = arts.length;
  for (const k of ['broom', 'washer', 'gloves', 'spray', 'bucket', 'vacuum', 'sponge', 'detergent', 'dustpan', 'iron', 'basket', 'duster', 'cloth', 'squeegee', 'mop']) if (arts.length < 12 && !arts.some(a => a[0] === k)) arts.push([k, null]);
  const line = !n ? 'Nothing on the list today' : doneN === n ? 'All done. Put your feet up!' : doneN ? `${doneN} of ${n} done` : `${plural(n, 'chore')} to do`;
  return `<section class="hero ${n && doneN === n ? 'all' : ''}">
    <div class="scatter" aria-hidden="true">${BITS.map(([k, x, y, s]) => `<i class="bit" style="left:${x}%;top:${y}%;width:${s}px">${DECO[k]}</i>`).join('')}
    ${arts.slice(0, 12).map(([k, d], i) => { const [x, y, a] = SLOTS[ORDER[i]]; return `<i class="thing s${ORDER[i]}" style="left:${x}%;top:${y}%;--a:${a}deg">${art(k)}${i < real ? (d ? shine : dust) : ''}</i>` }).join('')}</div>
    <div class="words"><h1><span>${P.DAYS[P.weekday(now)]}</span></h1><p class="date">${P.nice(now)}</p>
      <div class="stitch" role="img" aria-label="${doneN} of ${n} done"><b style="width:${n ? doneN / n * 100 : 0}%"></b></div><p class="line">${line}</p></div></section>`;
}
const blank = (pic, title, text, btn = '') => `<div class="blank">${art(pic)}<h2>${title}</h2><p>${text}</p>${btn}</div>`;

