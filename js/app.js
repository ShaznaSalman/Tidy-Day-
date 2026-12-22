/* Tidy Day: the pages and everything you can click. */
import { createStore } from './store.js';
import { createSync } from './sync.js';
import { cloud } from './cloud.js';
import * as P from './plan.js';
import { art, artName, ARTS, buddy, BUDDIES, DECO, shine, dust } from './art.js';
import { ROOMS, COLORS, SIZES, ideaToChore, SUPPLIES, DEEP, CHECKLISTS, QUICK } from './ideas.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = createStore(localStorage);
const sync = createSync({ store, cloud, onStatus: () => { drawTop(); if (view() === 'home') draw() } });
const ui = { who: 'all', week: 0, room: 'all', setup: null, ideas: false, deep: false, fair: 0, sprint: null, mail: '', busy: false };
const color = c => COLORS.includes(c) ? c : COLORS[0];

/* ---------- reading the list ---------- */
const members = () => store.all('member').sort((a, b) => (a.at || 0) - (b.at || 0));
const rooms = () => store.all('room').sort((a, b) => (a.at || 0) - (b.at || 0));
const chores = () => store.all('chore').filter(c => c.rep && c.start).sort((a, b) => a.title.localeCompare(b.title));
const doneId = (c, day) => `d_${c.id}_${day}`;
const doneOf = (c, day) => store.get(doneId(c, day));
const me = () => store.get(store.me) || null;
/* the people at home on a day: anyone away gets no turns */
const here = day => members().filter(m => !P.isAway(m, day)).map(m => m.id);
/* everything on one day: [{c, day, who, done, late}] */
function jobs(day, ids = here(day)) {
  return chores().filter(c => P.isDue(c, day)).map(c => ({ c, day, who: P.whoFor(c, day, ids), done: doneOf(c, day) }));
}
function leftovers(now) {
  const out = [];
  for (const c of chores()) {
    const day = P.leftover(c, now, d => !!doneOf(c, d));
    if (day) out.push({ c, day, who: P.whoFor(c, day, here(now)), done: null, late: true });
  }
  /* late ones ticked today stay visible for the rest of the day */
  for (const d of store.all('done')) if (d.day < now && P.dayOf(new Date(d.at)) === now) { const c = store.get(d.chore); if (c) out.push({ c, day: d.day, who: P.whoFor(c, d.day, here(now)), done: d, late: true }) }
  return out;
}
const supplies = () => store.all('supply').sort((a, b) => (a.at || 0) - (b.at || 0));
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
  by ||= P.whoFor(c, day, here(day)) || me()?.id || members()[0]?.id;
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

/* ---------- pages ---------- */
const V = {};
V.today = () => {
  const now = P.today(), due = jobs(now), late = leftovers(now), all = [...late, ...due];
  const mine = j => ui.who === 'all' || (j.done?.by || j.who) === ui.who || (!j.done && !j.who);
  const sort = a => a.filter(mine).sort((x, y) => !!x.done - !!y.done);
  const L = sort(late), D = sort(due), ms = members();
  const tomorrow = jobs(P.addDays(now, 1));
  const away = ms.filter(m => P.awayNow(m, now) && m.away.from <= P.addDays(now, 7));
  return hero(all) + `<div class="cols"><section class="list">
    ${away.map(m => `<p class="awaynote">${art('suitcase')}<span><b>${esc(m.name)}</b> ${P.isAway(m, now) ? `is away until ${P.nice(m.away.to || m.away.from)}` : `is away from ${P.nice(m.away.from)} to ${P.nice(m.away.to || m.away.from)}`}. Their turns go to the others.</span><button class="link" data-act="member" data-id="${m.id}">Change</button></p>`).join('')}
    <div class="bar">${ms.length > 1 ? `<div class="chips" role="group" aria-label="Whose chores">${[['all', 'Everyone'], ...ms.map(m => [m.id, m.name, m])].map(([id, n, m]) => `<button class="chip" data-act="who" data-id="${id}" aria-pressed="${ui.who === id}">${m ? face(m, 'tiny') : ''}${esc(n)}${m && P.isAway(m, now) ? ' <small>away</small>' : ''}</button>`).join('')}</div>` : '<span></span>'}<div class="row"><button class="btn quiet sprintbtn" data-act="sprint">${art('timer')}15-minute tidy</button><button class="btn" data-act="new">Add a chore</button></div></div>
    ${L.length ? `<h2 class="h">Left over</h2><div class="grid">${L.map(card).join('')}</div>` : ''}
    ${D.length ? `${L.length ? '<h2 class="h">Today</h2>' : ''}<div class="grid">${D.map(card).join('')}</div>` : !L.length ? (chores().length ? blank('sofa', 'A free day', ui.who === 'all' ? 'Nothing needs doing today.' : 'Nothing for this person today.') : blank('basket', 'Your list is empty', 'Pick from ready-made chores or write your own.', '<a class="btn" href="#chores">Choose chores</a>')) : ''}
    ${tomorrow.length ? `<details class="tom"><summary>Tomorrow: ${plural(tomorrow.length, 'chore')}</summary><ul>${tomorrow.map(j => `<li>${art(j.c.art)}${esc(j.c.title)} <span>${esc(store.get(j.who)?.name || 'Anyone')}</span></li>`).join('')}</ul></details>` : ''}
  </section><aside>${board()}${lowBox()}${treatBox()}</aside></div>`;
};
/* what is running low, on the Today page */
function lowBox() {
  const low = supplies().filter(s => s.low);
  if (!low.length) return '';
  return `<section class="panel shop"><h2 class="h">Running low</h2><ul class="lowlist">${low.slice(0, 6).map(s => `<li>${art(s.art)}<span>${esc(s.name)}</span><button class="btn sm quiet" data-act="bought" data-id="${s.id}">Got it</button></li>`).join('')}</ul>
    ${low.length > 6 ? `<p class="sub">and ${plural(low.length - 6, 'more thing')}</p>` : ''}<a class="link" href="#supplies">See the shopping list</a></section>`;
}
function board() {
  const from = P.monday(P.today()), rows = members().map(m => [m, starsFor(m.id, from)]).sort((a, b) => b[1] - a[1]), top = Math.max(1, ...rows.map(r => r[1]));
  return `<section class="panel"><h2 class="h">Stars this week</h2><ul class="board">${rows.map(([m, n]) => `<li>${face(m)}<div><span>${esc(m.name)}</span><i style="--c:${color(m.color)};--w:${n / top * 100}%"></i></div><b>${star}${n}</b></li>`).join('')}</ul></section>`;
}
function treatBox() {
  const ts = store.all('treat').sort((a, b) => a.cost - b.cost), who = me() || members()[0], have = who ? purse(who.id) : 0;
  return `<section class="panel towel"><h2 class="h">Treats</h2>${ts.length ? `<p class="sub">${esc(who?.name)} has ${plural(have, 'star')} to spend.</p><ul class="treats">${ts.map(t => `<li><button class="tname" data-act="treat" data-id="${t.id}" aria-label="Change ${esc(t.name)}">${esc(t.name)}</button><button class="btn sm ${have >= t.cost ? '' : 'quiet'}" data-act="claim" data-id="${t.id}" ${have >= t.cost ? '' : 'disabled'}>${star}${t.cost}</button></li>`).join('')}</ul>` : '<p class="sub">Choose what stars can be swapped for: film night, choosing dinner, a late bedtime.</p>'}
    <button class="link" data-act="treat">Add a treat</button></section>`;
}
V.week = () => {
  const now = P.today(), start = P.addDays(P.monday(now), ui.week * 7), days = Array.from({ length: 7 }, (_, i) => P.addDays(start, i));
  return `<div class="head"><div><h1>${ui.week === 0 ? 'This week' : ui.week === 1 ? 'Next week' : ui.week === -1 ? 'Last week' : 'Week'}</h1><p class="sub">${P.nice(days[0])} to ${P.nice(days[6])}</p></div>
    <div class="row"><button class="btn quiet" data-act="week" data-n="-1">Earlier</button>${ui.week ? '<button class="btn quiet" data-act="week" data-n="0">This week</button>' : ''}<button class="btn quiet" data-act="week" data-n="1">Later</button></div></div>
  <div class="weekgrid">${days.map((d, i) => { const list = jobs(d); return `<section class="day ${d === now ? 'now' : ''} ${d < now ? 'past' : ''}"><h2>${P.DAYS[i]} <span>${+d.slice(8)}</span></h2>${members().filter(m => P.isAway(m, d)).map(m => `<p class="awayday">${art('suitcase')}${esc(m.name)} away</p>`).join('')}
    ${list.map(({ c, who, done }) => { const m = store.get(done?.by || who), inner = `${art(c.art)}<span>${esc(c.title)}<small>${face(m, 'dot')}${esc(m?.name || 'Anyone')}</small></span>`;
      return d > now ? `<button class="slip" data-act="edit" data-id="${c.id}">${inner}</button>` : `<button class="slip ${done ? 'done' : ''}" data-act="${done ? 'untick' : 'tick'}" data-id="${c.id}" data-day="${d}" data-k="w${c.id}${d}" aria-pressed="${!!done}">${inner}</button>` }).join('') || '<p class="none">Free</p>'}
    <button class="link" data-act="new" data-day="${d}" aria-label="Add a chore on ${P.DAYS[i]}">Add</button></section>` }).join('')}</div>
  <p class="sub hint">Click a chore on today or an earlier day to tick it. Click one on a later day to change it.</p>`;
};
V.rooms = () => {
  const now = P.today(), cs = chores(), last = {};
  for (const d of store.all('done')) if (!d.skip) last[d.chore] = Math.max(last[d.chore] || 0, d.at);
  const box = (rm, list) => {
    const late = list.filter(c => P.leftover(c, now, d => !!doneOf(c, d)) || (P.isDue(c, now) && !doneOf(c, now))).length;
    const fresh = !list.length ? 'No chores here yet' : late ? `${plural(late, 'thing')} to do` : list.some(c => last[c.id]) ? 'Sparkling' : 'Nothing due today';
    return `<section class="room"><header>${art(rm.art)}${late ? dust : list.some(c => last[c.id]) ? shine : ''}<div><h2>${esc(rm.name)}</h2><p>${fresh}</p></div>${rm.id ? `<button class="link" data-act="room" data-id="${rm.id}" aria-label="Change ${esc(rm.name)}">Change</button>` : ''}</header>
      <ul>${list.map(c => { const ago = last[c.id] ? P.diffDays(P.dayOf(new Date(last[c.id])), now) : null; return `<li><button data-act="edit" data-id="${c.id}">${art(c.art)}<span>${esc(c.title)}<small>${ago == null ? 'Not done yet' : ago === 0 ? 'Done today' : ago === 1 ? 'Done yesterday' : `Done ${ago} days ago`}</small></span></button></li>` }).join('')}</ul>
      <button class="link" data-act="new" data-room="${rm.id || ''}">Add a chore${rm.id ? ' here' : ''}</button></section>`;
  };
  const rs = rooms(), loose = cs.filter(c => !rs.some(r => r.id === c.room));
  return `<div class="head"><div><h1>Rooms</h1><p class="sub">What each room needs, and when it was last done.</p></div><button class="btn" data-act="room">Add a room</button></div>
    <div class="rooms">${rs.map(r => box(r, cs.filter(c => c.room === r.id))).join('')}${loose.length ? box({ name: 'Anywhere', art: 'bag' }, loose) : ''}</div>`;
};
V.chores = () => {
  const cs = chores(), have = new Set(cs.map(c => c.title.toLowerCase())), now = P.today(), showIdeas = ui.ideas || !cs.length;
  return `<div class="head"><div><h1>All chores</h1><p class="sub">${cs.length ? `${plural(cs.length, 'chore')} on the list.` : 'Nothing here yet. Tap a ready-made one below to add it.'}</p></div>
    <div class="row"><button class="btn quiet" data-act="ideas" aria-expanded="${showIdeas}">${showIdeas && cs.length ? 'Hide ready-made chores' : 'Ready-made chores'}</button><button class="btn quiet" data-act="deep" aria-expanded="${ui.deep}">${ui.deep ? 'Hide deep cleans' : 'Deep cleans & big days'}</button><button class="btn" data-act="new">Write your own</button></div></div>
  ${ui.deep ? deepBox(have, now) : ''}
  ${showIdeas ?`<section class="ideas">${ROOMS.map((r, ri) => `<div><h2 class="h">${r.name}</h2>${r.chores.map((i, ci) => { const on = have.has(i[0].toLowerCase()); return `<button class="idea" data-act="idea" data-r="${ri}" data-c="${ci}" data-k="i${ri}-${ci}" ${on ? 'disabled' : ''}>${art(i[1])}<span>${i[0]}<small>${on ? 'On your list' : P.repText(ideaToChore(i, '', now))}</small></span></button>` }).join('')}</div>`).join('')}</section>` : ''}
  ${cs.length ? `<div class="table" role="list">${cs.map(c => { const nx = P.nextDue(c, now), m = nx && store.get(P.whoFor(c, nx, here(nx))), many = (c.who || []).filter(i => store.get(i)); return `<button role="listitem" class="tr ${c.paused ? 'off' : ''}" data-act="edit" data-id="${c.id}">${art(c.art)}<b>${esc(c.title)}<small>${esc(roomName(c.room))}</small></b><span>${P.repText(c)}</span><span class="who">${many.length ? many.map(i => face(store.get(i), 'tiny')).join('') + (many.length > 1 ? ' taking turns' : ' ' + esc(store.get(many[0]).name)) : 'Anyone'}</span><span>${c.paused ? 'Paused' : !nx ? 'Finished' : nx === now ? 'Today' : nx === P.addDays(now, 1) ? 'Tomorrow' : P.niceShort(nx)}${many.length > 1 && m ? `, ${esc(m.name)}` : ''}</span></button>` }).join('')}</div>` : ''}`;
};
/* deep cleans that come round each season or once a year, and lists for one big day */
function deepBox(have, now) {
  const often = n => n === 3 ? 'Each season' : n === 12 ? 'Once a year' : `Every ${n} months`;
  return `<section class="deep"><div class="deephead">${art('curtain')}<div><h2 class="h">Deep-clean seasons</h2><p class="sub">Big jobs that only come round every few months. Add one and it pops up on the right day.</p></div></div>
    <div class="deepgrid">${[3, 6, 12].map(n => `<div><h3>${often(n)}</h3>${DEEP.map((x, i) => [x, i]).filter(([x]) => x[2] === n).map(([x, i]) => { const on = have.has(x[0].toLowerCase()); return `<button class="idea" data-act="deepidea" data-i="${i}" data-k="dp${i}" ${on ? 'disabled' : ''}>${art(x[1])}<span>${esc(x[0])}<small>${on ? 'On your list' : `${SIZES[x[3]][0]}, ${SIZES[x[3]][1]} stars`}</small></span></button>` }).join('')}</div>`).join('')}</div>
    <h2 class="h bigdays">Big days</h2><p class="sub">A ready-made list for one day. Pick the day and who helps, and the chores are shared out.</p>
    <div class="lists">${CHECKLISTS.map(([name, pic, why, list], i) => `<button class="listcard" data-act="checklist" data-i="${i}">${art(pic)}<b>${esc(name)}</b><span>${esc(why)}</span><small>${plural(list.length, 'chore')}</small></button>`).join('')}</div></section>`;
}
function checklistForm(i) {
  const [name, , why, list] = CHECKLISTS[i], ms = members(), sat = P.addDays(P.today(), (5 - P.weekday(P.today()) + 7) % 7 || 7);
  open(esc(name), `<form data-form="checklist" data-i="${i}"><p class="sub">${esc(why)}</p>
    <label>Which day?<input name="day" type="date" required value="${sat}" min="${P.today()}"></label>
    <fieldset><legend>The chores</legend><div class="checks">${list.map(([t, a], j) => `<label><input type="checkbox" name="c${j}" checked>${art(a)}<span>${esc(t)}</span></label>`).join('')}</div></fieldset>
    ${ms.length > 1 ? `<fieldset><legend>Who helps?</legend><div class="whos">${ms.map(m => `<label><input type="checkbox" name="who" value="${m.id}" checked>${face(m)}<span>${esc(m.name)}</span></label>`).join('')}</div><p class="sub">The chores are shared out between them in turn.</p></fieldset>` : ''}
    <div class="row end"><button class="btn">Add to that day</button></div></form>`);
}

/* the shopping list for cleaning things */
V.supplies = () => {
  const all = supplies(), low = all.filter(s => s.low), have = new Set(all.map(s => s.name.toLowerCase())), starters = SUPPLIES.filter(([n]) => !have.has(n.toLowerCase()));
  return `<div class="head"><div><h1>Supplies</h1><p class="sub">Tap something when it’s running low. It goes on everyone’s shopping list.</p></div><button class="btn" data-act="supply">Add something</button></div>
  <div class="cols supcols"><section>
    ${all.length ? `<div class="shelf">${all.map(s => `<article class="tin ${s.low ? 'low' : ''}"><button class="tinpic" data-act="supply" data-id="${s.id}" aria-label="Change ${esc(s.name)}">${art(s.art)}</button><b>${esc(s.name)}</b>
      <button class="btn sm ${s.low ? '' : 'quiet'}" data-act="${s.low ? 'bought' : 'runlow'}" data-id="${s.id}" data-k="s${s.id}" aria-pressed="${!!s.low}">${s.low ? 'Got it' : 'Running low'}</button>${s.low ? '<i class="tag">Buy</i>' : ''}</article>`).join('')}</div>` : blank('soap', 'Nothing here yet', 'Add the things your house uses, then mark them when they run low.')}
    ${starters.length ? `<h2 class="h starters">Things most homes use</h2><div class="starterrow">${starters.map(([n, a]) => `<button class="idea" data-act="addsupply" data-name="${esc(n)}" data-art="${a}">${art(a)}<span>${esc(n)}</span></button>`).join('')}</div>
      ${starters.length > 2 ? '<button class="link" data-act="addallsupplies">Add all of these</button>' : ''}` : ''}
  </section><aside><section class="panel towel shoplist"><h2 class="h">Shopping list</h2>
    ${low.length ? `<ul class="lowlist">${low.map(s => `<li>${art(s.art)}<span>${esc(s.name)}<small>${s.by && store.get(s.by) ? `Added by ${esc(store.get(s.by).name)}` : ''}</small></span><button class="btn sm quiet" data-act="bought" data-id="${s.id}">Got it</button></li>`).join('')}</ul>
      <div class="row"><button class="btn sm" data-act="copylist">Copy the list</button><button class="link" data-act="gotall">Got everything</button></div>` : '<p class="sub">Nothing to buy. Everything is stocked up.</p>'}
  </section></aside></div>`;
};
function supplyForm(s) {
  const isNew = !s; s ||= { name: '', art: 'soap' };
  open(isNew ? 'Add a supply' : esc(s.name), `<form data-form="supply" data-id="${s.id || ''}"><label>What is it?<input name="name" required maxlength="60" value="${esc(s.name)}" placeholder="Dish soap" ${isNew ? 'autofocus' : ''}></label>
    <fieldset><legend>Picture</legend>${pics('art', ARTS, s.art, art)}</fieldset>
    <div class="row end">${isNew ? '' : `<button type="button" class="link red" data-act="delsupply" data-id="${s.id}">Remove</button>`}<button class="btn">${isNew ? 'Add' : 'Save'}</button></div></form>`);
}

/* a 15-minute tidy: one chore at a time against the clock */
const SPRINT = 15 * 60 * 1000;
function sprintQueue() {
  const now = P.today(), who = me()?.id;
  const todo = [...leftovers(now), ...jobs(now)].filter(j => !j.done), mine = todo.filter(j => !who || !j.who || j.who === who);
  const list = (mine.length ? mine : todo).sort((a, b) => (a.c.size || 1) - (b.c.size || 1));
  return [...list.map(j => ({ id: j.c.id, day: j.day })), ...QUICK.map((q, i) => ({ quick: i }))];
}
const left = () => { const s = ui.sprint; return s.paused != null ? s.paused : Math.max(0, s.end - Date.now()) };
const clock = ms => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` };
function taskOf(t) {
  if (t.quick != null) { const [title, a] = QUICK[t.quick]; return { title, art: a, where: 'A quick bonus', stars: 0 } }
  const c = store.get(t.id); return c && !doneOf(c, t.day) ? { title: c.title, art: c.art, where: roomName(c.room), stars: starsOf(c), note: c.note } : null;
}
V.sprint = () => {
  const s = ui.sprint;
  if (!s) return `<section class="sprint intro">${art('timer')}<h1>15-minute tidy</h1><p class="sub">One job at a time, quickest first. Stop whenever the timer rings.</p><button class="btn lg" data-act="sprintgo">Start the timer</button><a class="link" href="#today">Back to today</a></section>`;
  if (s.over || !s.queue.some(t => taskOf(t))) {
    return `<section class="sprint end">${BITS.slice(0, 8).map(([k, x, y, z]) => `<i class="bit" style="left:${x}%;top:${y}%;width:${z}px">${DECO[k]}</i>`).join('')}${art('timer')}${shine}
      <h1>${s.done ? 'Well done!' : 'Time’s up'}</h1><p class="big">${s.done ? `${plural(s.done, 'job')} done in ${clock(SPRINT - left())}` : 'Nothing got ticked this time. That’s all right.'}</p>
      ${s.stars ? `<p class="line">${star}${s.stars} stars earned</p>` : ''}<div class="row center"><button class="btn" data-act="sprintgo">Another 15 minutes</button><a class="btn quiet" href="#today">Back to today</a></div></section>`;
  }
  const t = s.queue.find(x => taskOf(x)), job = taskOf(t), next = s.queue.filter(x => x !== t && taskOf(x)).slice(0, 3), frac = left() / SPRINT;
  return `<section class="sprint"><div class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="track"/><circle id="ring" cx="60" cy="60" r="52" class="ring" style="stroke-dashoffset:${(1 - frac) * 326.7}"/></svg><b id="clock" role="timer" aria-live="off">${clock(left())}</b><small>${s.paused != null ? 'Paused' : 'left'}</small></div>
    <div class="now"><div class="nowpic">${art(job.art)}</div><p class="kick">${t.quick != null ? 'Bonus job' : 'Next job'}</p><h1>${esc(job.title)}</h1><p class="sub">${esc(job.where)}${job.stars ? ` · ${star}${job.stars}` : ''}</p>${job.note ? `<p class="note">${esc(job.note)}</p>` : ''}
      <div class="row center"><button class="btn lg" data-act="sprintdone">Done</button><button class="btn quiet" data-act="sprintskip">Not now</button></div></div>
    <div class="side">${next.length ? `<h2 class="h">Up next</h2><ul>${next.map(x => { const j = taskOf(x); return `<li>${art(j.art)}<span>${esc(j.title)}</span></li>` }).join('')}</ul>` : ''}
      <p class="tally">${s.done ? `${plural(s.done, 'job')} done so far` : 'Let’s go!'}</p>
      <div class="row"><button class="btn quiet sm" data-act="sprintpause">${s.paused != null ? 'Carry on' : 'Pause'}</button><button class="link" data-act="sprintstop">Stop</button></div></div></section>`;
};
let sprintTimer = null;
function sprintTickTock() {
  clearInterval(sprintTimer);
  sprintTimer = setInterval(() => {
    const s = ui.sprint; if (!s || view() !== 'sprint') { clearInterval(sprintTimer); return }
    if (s.paused != null) return;
    const ms = left(), c = $('#clock'), r = $('#ring');
    if (c) c.textContent = clock(ms); if (r) r.style.strokeDashoffset = (1 - ms / SPRINT) * 326.7;
    if (ms <= 0) { s.over = true; clearInterval(sprintTimer); draw(); toast('Time’s up! Great effort.') }
  }, 500);
}

/* who did how much: effort counts, so a big job is worth more than a quick one */
function fairBox() {
  const now = P.today(), from = P.addDays(P.monday(now), ui.fair * 7), to = ui.fair ? P.addDays(from, 6) : now, ms = members();
  const { total, rows } = P.fairShare(ms, store.all('done'), from, to);
  const pct = x => Math.round(x * 100) + '%';
  return `<h2 class="h">Fair shares</h2><div class="row fairtabs" role="group" aria-label="Which week">${[[0, 'This week'], [-1, 'Last week']].map(([n, t]) => `<button class="chip" data-act="fair" data-n="${n}" aria-pressed="${ui.fair === n}">${t}</button>`).join('')}</div>
    ${total ? `<div class="fairbar" role="img" aria-label="${rows.filter(r => r.got).map(r => `${store.get(r.id).name} ${pct(r.share)}`).join(', ')}">${rows.filter(r => r.got).map(r => `<i style="flex:${r.got};background:${color(store.get(r.id).color)}"></i>`).join('')}</div>
      <ul class="fair">${rows.map(r => { const m = store.get(r.id), diff = r.share - r.fair; return `<li>${face(m, 'tiny')}<span><b>${esc(m.name)}</b><small>${r.fair ? `${r.got} stars · ${pct(r.share)} of the work` : 'Away all week'}</small></span>
        <span class="meter"><i style="width:${Math.min(100, r.share * 100)}%;background:${color(m.color)}"></i>${r.fair ? `<em style="left:${r.fair * 100}%" title="Fair share ${pct(r.fair)}"></em>` : ''}</span>
        <span class="verdict">${!r.fair ? '' : Math.abs(diff) < .08 ? 'Fair' : diff > 0 ? 'Doing extra' : 'Could do more'}</span></li>` }).join('')}</ul>
      <p class="sub">The line on each bar is a fair share. People away get a smaller share.</p>` : '<p class="sub">Tick some chores and you’ll see how the work is shared out.</p>'}`;
}

V.home = () => {
  const ms = members(), hist = [...store.all('done').filter(d => !d.skip).map(d => ({ at: d.at, by: d.by, text: d.title, art: d.art, n: d.stars })), ...store.all('claim').map(c => ({ at: c.at, by: c.by, text: `Treat: ${c.name}`, n: -c.cost, id: c.id }))].sort((a, b) => b.at - a.at).slice(0, 14);
  return `<div class="head"><div><h1>${esc(store.house?.name || 'Household')}</h1><p class="sub">Who lives here, and who can see this list.</p></div><button class="btn" data-act="member">Add a person</button></div>
  <div class="people">${ms.map(m => `<button class="person" data-act="member" data-id="${m.id}" style="--c:${color(m.color)}">${buddy(m.buddy)}<b>${esc(m.name)}</b><span>${plural(purse(m.id), 'star')} to spend</span>${store.me === m.id ? '<em>This is you</em>' : ''}${P.awayNow(m, P.today()) ? `<em class="away">${art('suitcase')}Away ${P.isAway(m, P.today()) ? 'until' : 'from'} ${P.niceShort(P.isAway(m, P.today()) ? m.away.to || m.away.from : m.away.from)}</em>` : ''}</button>`).join('')}</div>
  ${ms.length > 1 ? `<section class="panel fairpanel">${fairBox()}</section>` : ''}
  <div class="cols even"><section class="panel">${shareBox()}</section>
    <section class="panel"><h2 class="h">Lately</h2>${hist.length ? `<ul class="hist">${hist.map(h => `<li>${face(store.get(h.by), 'tiny')}<span><b>${esc(store.get(h.by)?.name || 'Someone')}</b> ${esc(h.text)}<small>${ago(h.at)}</small></span>${h.id ? `<button class="link" data-act="unclaim" data-id="${h.id}">Undo</button>` : ''}<b class="st">${star}${h.n > 0 ? '+' : '−'}${Math.abs(h.n)}</b></li>`).join('')}</ul>` : '<p class="sub">Finished chores will show up here.</p>'}</section></div>
  <div class="cols even"><section class="panel"><h2 class="h">Keep a copy</h2><p class="sub">Save everything to a file, or bring back one you saved. Bringing one back adds to what is here.</p><div class="row"><button class="btn quiet" data-act="save">Save a copy</button><label class="btn quiet">Bring one back<input type="file" id="restore" accept=".json,application/json"></label></div>${installPrompt ? '<hr><p class="sub">Put Tidy Day on this device like any other app. It works without internet too.</p><button class="btn quiet" data-act="install">Install Tidy Day</button>' : ''}</section>
    <section class="panel">${treatBox().replace(/^<section[^>]*>|<\/section>$/g, '')}</section></div>`;
};
const ago = t => { const d = P.diffDays(P.dayOf(new Date(t)), P.today()); return d <= 0 ? 'Today, ' + new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d === 1 ? 'Yesterday' : P.niceShort(P.dayOf(new Date(t))) };
function shareBox() {
  const st = sync.status, h = store.house, err = st.error ? `<p class="err">${esc(st.error)}</p>` : '';
  if (!cloud.ready) return '<h2 class="h">Share with your household</h2><p class="sub">Everything is saved on this device. Sharing isn’t set up for this copy of the app.</p>';
  if (!cloud.user) return `<h2 class="h">Share with your household</h2><p class="sub">Sign in to see the same list on everyone’s phone and laptop. Without it, everything stays on this device.</p>
    ${ui.mail ? `<form data-form="code"><label>Code sent to ${esc(ui.mail)}<input name="code" inputmode="numeric" autocomplete="one-time-code" required maxlength="10" placeholder="6-digit code"></label><div class="row"><button class="btn">Sign in</button><button type="button" class="link" data-act="othermail">Use another email</button></div></form>` : `<form data-form="mail"><label>Your email<input name="email" type="email" autocomplete="email" required></label><button class="btn">Send me a code</button></form>`}`;
  const out = `<button class="link" data-act="signout">Sign out (${esc(cloud.user.email)})</button>`;
  if (st.state === 'choose') return `<h2 class="h">You’re already in ${esc(st.other?.name)}</h2><p class="sub">This device has its own list. Opening the shared one replaces it, so save a copy first if you want to keep it.</p><div class="row"><button class="btn quiet" data-act="save">Save a copy</button><button class="btn" data-act="usehouse">Open the shared list</button></div>${out}`;
  if (!h) return `<h2 class="h">Share with your household</h2><p class="sub">You’re signed in. Share this list, or join one someone else started.</p>${err}
    <form data-form="create"><label>Name your household<input name="name" required maxlength="60" placeholder="Our home"></label><button class="btn">Share this list</button></form><hr>
    <form data-form="join"><label>Or join with an invite code<input name="code" required maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="ABCDE-FGHJK"></label><button class="btn quiet">Join</button>${store.empty ? '' : '<p class="sub">Joining replaces the list on this device.</p>'}</form>${out}`;
  const code = h.invite_code.slice(0, 5) + '-' + h.invite_code.slice(5);
  return `<h2 class="h">Shared list</h2><p class="sub">${{ ok: 'Up to date on every device.', busy: 'Updating…', waiting: `${store.waiting ? plural(store.waiting, 'change') + ' waiting to send.' : 'Waiting for a connection.'}` }[st.state] || ''}</p>${err}
    <p class="code"><span>Invite code</span><b>${esc(code)}</b><button class="btn sm quiet" data-act="copycode" data-code="${esc(code)}">Copy</button></p>
    <p class="sub">Anyone with this code can join and change the list.${h.owner ? ' <button class="link" data-act="newcode">Make a new code</button>' : ''}</p>
    <ul class="accs">${(h.people || []).map(p => `<li>${esc(p.name)}${p.owner ? ' <small>runs the household</small>' : ''}${h.owner && p.user_id !== cloud.user.id ? `<button class="link" data-act="kick" data-id="${p.user_id}" data-name="${esc(p.name)}">Remove</button>` : ''}</li>`).join('')}</ul>
    <div class="row">${out}<button class="link" data-act="leave">Leave this household</button></div>`;
}
/* first visit */
V.setup = () => {
  const s = ui.setup ||= { names: [{ name: '', buddy: 'sponge', color: COLORS[0] }], rooms: [0, 1, 2, 4] };
  return `<section class="hero intro"><div class="scatter" aria-hidden="true">${BITS.map(([k, x, y, z]) => `<i class="bit" style="left:${x}%;top:${y}%;width:${z}px">${DECO[k]}</i>`).join('')}${['broom', 'spray', 'sponge', 'bucket', 'gloves', 'washer', 'vacuum', 'detergent', 'basket', 'iron', 'duster', 'dustpan'].map((k, i) => `<i class="thing s${i}" style="left:${SLOTS[i][0]}%;top:${SLOTS[i][1]}%;--a:${SLOTS[i][2]}deg">${art(k)}</i>`).join('')}</div>
    <div class="words"><h1><span>Tidy Day</span></h1><p class="date">chores, shared out fairly</p></div></section>
  <form class="setup" data-form="setup"><section><h2>Who lives here?</h2><div id="names">${s.names.map((n, i) => `<div class="nm"><button type="button" data-act="nextbuddy" data-i="${i}" aria-label="Change picture">${face(n, 'big')}</button><input name="n${i}" value="${esc(n.name)}" maxlength="40" placeholder="${i ? 'Another name' : 'Your name'}" aria-label="${i ? 'Name' : 'Your name'}" ${i ? '' : 'required'}></div>`).join('')}</div>${s.names.length < 8 ? '<button type="button" class="link" data-act="morenames">Add another person</button>' : ''}<p class="sub">Click a picture to change it.</p></section>
    <section><h2>Which rooms do you clean?</h2><div class="pickrooms">${ROOMS.map((r, i) => `<label><input type="checkbox" name="r${i}" ${s.rooms.includes(i) ? 'checked' : ''}>${art(r.art)}<span>${r.name}</span></label>`).join('')}</div></section>
    <div class="go"><button class="btn lg">Make my list</button><p class="sub">You’ll get a few starter chores for each room. Everything can be changed.</p>${cloud.ready ? '<button type="button" class="link" data-act="havecode">I have an invite code</button>' : ''}</div></form>`;
};

/* ---------- drawing ---------- */
const TABS = [['today', 'Today', 'sponge'], ['week', 'Week', 'broom'], ['rooms', 'Rooms', 'window'], ['chores', 'Chores', 'basket'], ['supplies', 'Supplies', 'soap'], ['home', 'Household', 'sofa']];
const view = () => { const h = location.hash.slice(1); return !members().length ? (h === 'home' ? 'home' : 'setup') : V[h] && h !== 'setup' ? h : 'today' };
function drawTop() {
  const v = view(), m = me() || members()[0], st = sync.status.state;
  $('#top').innerHTML = `<a class="brand" href="#today">${art('sponge')}<span>Tidy Day</span></a>
    ${v === 'setup' ? '' : `<nav aria-label="Main">${TABS.map(([k, n, a]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ''}>${art(a)}<span>${n}</span></a>`).join('')}</nav>`}
    <div class="right">${store.full ? '<span class="err">This device is out of space: save a copy</span>' : st === 'waiting' ? '<a class="cloudy" href="#home">Changes waiting</a>' : st === 'choose' ? '<a class="cloudy" href="#home">Shared list found</a>' : ''}${m ? `<button class="iam" data-act="iam" aria-label="You are ${esc(m.name)}. Change">${face(m)}<span>${esc(m.name)}</span></button>` : ''}</div>`;
}
let shown = '', seenDay = P.today();
function draw() {
  const v = view(), act = document.activeElement, key = act?.dataset?.k, open = !!$('details.tom')?.open;
  /* don't wipe something half typed */
  const typed = v === shown && v !== 'setup' ? $$('#app form input').filter(i => i.value).map(i => [i.form.dataset.form, i.name, i.value]) : [], focus = act?.form && $('#app').contains(act) ? [act.form.dataset.form, act.name] : null;
  if (ui.who !== 'all' && !store.get(ui.who)) ui.who = 'all';
  $('#app').innerHTML = V[v](); $('#app').className = 'v-' + v;
  for (const [f, n, val] of typed) { const i = $(`form[data-form="${f}"] [name="${n}"]`); if (i) i.value = val }
  if (focus) $(`form[data-form="${focus[0]}"] [name="${focus[1]}"]`)?.focus({ preventScroll: true });
  if (key) $(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  if (open && $('details.tom')) $('details.tom').open = true;
  document.title = v === 'setup' || v === 'today' ? 'Tidy Day' : `${TABS.find(t => t[0] === v)?.[1] || '15-minute tidy'} · Tidy Day`;
  if (v === 'sprint' && ui.sprint && !ui.sprint.over) sprintTickTock();
  if (shown !== v) { if (shown) { scrollTo(0, 0); $('#app').focus({ preventScroll: true }) } shown = v }
  drawTop();
}

/* ---------- pop-ups ---------- */
const dlg = $('#dlg');
function open(title, body) { dlg.innerHTML = `<header><h2 id="dlgT">${title}</h2><button class="x" data-act="shut" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>${body}`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0 }
const shut = () => dlg.close();
dlg.addEventListener('mousedown', e => { if (e.target === dlg) shut() });
function ask(title, text, yes, then) { open(title, `<p>${text}</p><div class="row end"><button class="btn quiet" data-act="shut">Cancel</button><button class="btn red" id="yes">${yes}</button></div>`); $('#yes').onclick = () => { shut(); then() } }
let tt;
function toast(html, btns = []) {
  const t = $('#toast'); t.innerHTML = `<span>${html}</span>`; clearTimeout(tt);
  for (const [n, f] of btns) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { t.className = ''; f() }; t.append(b) }
  t.className = 'on'; tt = setTimeout(() => t.className = '', btns.length ? 7000 : 4000);
}
const pics = (name, list, cur, f) => `<div class="pics">${list.map(k => `<label title="${artName(k)}"><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''} aria-label="${artName(k)}">${f(k)}</label>`).join('')}</div>`;
function choreForm(c) {
  const isNew = !c.id, r = c.rep, kind = r.t === 'days' && (r.n || 1) === 1 ? 'daily' : r.t, ms = members();
  open(isNew ? 'New chore' : 'Change chore', `<form data-form="chore" data-id="${c.id || ''}" data-kind="${kind}">
    <label>What needs doing?<input name="title" required maxlength="80" value="${esc(c.title)}" ${isNew ? 'autofocus' : ''}></label>
    <fieldset><legend>Picture</legend>${pics('art', ARTS, c.art, art)}</fieldset>
    <div class="two"><label>Room<select name="room"><option value="">Anywhere</option>${rooms().map(x => `<option value="${x.id}" ${x.id === c.room ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label>How often<select name="kind">${[['once', 'Just once'], ['daily', 'Every day'], ['days', 'Every few days'], ['week', 'On certain weekdays'], ['month', 'Monthly, seasonal or yearly']].map(([k, n]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="two"><label class="if days">Every how many days?<input name="n" type="number" min="2" max="180" value="${r.t === 'days' && r.n > 1 ? r.n : 3}"></label>
      <label class="if month">Day of the month<input name="mday" type="number" min="1" max="31" value="${r.day || +c.start.slice(8)}"></label>
      <label class="if month">Repeat<select name="mn">${[[1, 'Every month'], [2, 'Every 2 months'], [3, 'Each season (3 months)'], [6, 'Every 6 months'], [12, 'Once a year']].map(([n, t]) => `<option value="${n}" ${n === (r.t === 'month' ? r.n || 1 : 1) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="if week">Repeat<select name="wn">${[1, 2, 3, 4].map(n => `<option value="${n}" ${n === (r.t === 'week' ? r.n : 1) ? 'selected' : ''}>${n === 1 ? 'Every week' : `Every ${n} weeks`}</option>`).join('')}</select></label>
      <label><span class="sd">Starting</span><input name="start" type="date" required value="${c.start}"></label></div>
    <fieldset class="if week"><legend>Which days?</legend><div class="dows">${P.DAYS.map((d, i) => `<label><input type="checkbox" name="d${i}" ${(r.days || [P.weekday(c.start)]).includes(i) ? 'checked' : ''}><span>${d.slice(0, 3)}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Who does it?</legend><div class="whos">${ms.map(m => `<label><input type="checkbox" name="who" value="${m.id}" ${(c.who || []).includes(m.id) ? 'checked' : ''}>${face(m)}<span>${esc(m.name)}</span></label>`).join('')}</div><p class="sub">Choose one person, several to take turns, or nobody if anyone can do it.</p></fieldset>
    <fieldset><legend>How big is it?</legend><div class="dows">${Object.entries(SIZES).map(([k, [n, s]]) => `<label><input type="radio" name="size" value="${k}" ${+k === (c.size || 1) ? 'checked' : ''}><span>${n}, ${s} stars</span></label>`).join('')}</div></fieldset>
    <label>Notes<textarea name="note" maxlength="1000" rows="2">${esc(c.note)}</textarea></label>
    <p class="err" hidden></p>
    <div class="row end">${isNew ? '' : `<button type="button" class="link red" data-act="delchore" data-id="${c.id}">Remove</button><button type="button" class="btn quiet" data-act="pause" data-id="${c.id}">${c.paused ? 'Start again' : 'Pause'}</button>`}<button class="btn">${isNew ? 'Add chore' : 'Save'}</button></div></form>`);
}
function memberForm(m) {
  const isNew = !m;
  m ||= { name: '', buddy: BUDDIES[members().length % BUDDIES.length], color: COLORS[members().length % COLORS.length] };
  open(isNew ? 'Add a person' : esc(m.name), `<form data-form="member" data-id="${m.id || ''}"><label>Name<input name="name" required maxlength="40" value="${esc(m.name)}" ${isNew ? 'autofocus' : ''}></label>
    <fieldset><legend>Picture</legend>${pics('buddy', BUDDIES, m.buddy, buddy)}</fieldset>
    <fieldset><legend>Colour</legend><div class="dows cols8">${COLORS.map((c, i) => `<label><input type="radio" name="color" value="${c}" ${c === m.color ? 'checked' : ''} aria-label="Colour ${i + 1}"><span style="background:${c}"></span></label>`).join('')}</div></fieldset>
    ${isNew ? '' : `<fieldset class="awayset"><legend>${art('suitcase')}Away for a while?</legend><p class="sub">Travelling, ill or busy with exams: their chores go to the others until they’re back.</p>
      <div class="two"><label>From<input name="afrom" type="date" value="${m.away?.from || ''}"></label><label>Last day away<input name="ato" type="date" value="${m.away?.to || ''}"></label></div>
      ${m.away?.from ? '<button type="button" class="link" data-act="back">They’re back now</button>' : ''}<p class="err" hidden></p></fieldset>`}
    <div class="row end">${isNew ? '' : `${members().length > 1 ? `<button type="button" class="link red" data-act="delmember" data-id="${m.id}">Remove</button>` : ''}${store.me === m.id ? '' : `<button type="button" class="btn quiet" data-act="setme" data-id="${m.id}">This is me</button>`}`}<button class="btn">${isNew ? 'Add' : 'Save'}</button></div></form>`);
}
function iam(title = 'Who are you?') { open(title, `<p class="sub">Chores that anyone can do are counted for you on this device.</p><div class="pickface">${members().map(m => `<button data-act="setme" data-id="${m.id}">${face(m, 'big')}<span>${esc(m.name)}</span></button>`).join('')}</div>`) }

/* ---------- clicks ---------- */
async function net(f) { if (ui.busy) return; ui.busy = true; document.body.classList.add('busy'); try { await f() } catch (e) { toast(esc(e.message)) } finally { ui.busy = false; document.body.classList.remove('busy'); draw() } }
const A = {
  shut, new: d => choreForm({ title: '', art: 'sponge', room: d.room || '', rep: { t: 'week', n: 1, days: [P.weekday(d.day || P.today())] }, start: d.day || P.today(), size: 1, who: [], note: '' }),
  edit: d => { const c = store.get(d.id); if (c) choreForm(c) },
  tick: (d, el) => { bubbles(el); tick(d.id, d.day) },
  untick: d => store.del(doneId({ id: d.id }, d.day)),
  credit: d => { const c = store.get(d.id), x = c && doneOf(c, d.day); shut(); if (x) { store.put('done', { ...x, by: d.by }); toast(`${x.stars} stars for ${esc(store.get(d.by).name)}.`) } },
  skip: d => { const c = store.get(d.id); store.put('done', { id: doneId(c, d.day), chore: c.id, title: c.title, art: c.art, day: d.day, by: me()?.id || null, at: Date.now(), stars: 0, skip: true }); toast(`<b>${esc(c.title)}</b> skipped this time.`, [['Undo', () => store.del(doneId(c, d.day))]]) },
  who: d => { ui.who = d.id; draw() },
  week: d => { ui.week = +d.n ? ui.week + +d.n : 0; draw() },
  ideas: () => { ui.ideas = !ui.ideas; draw() },
  idea: d => { const r = ROOMS[d.r], i = r.chores[d.c]; let rm = rooms().find(x => x.name.toLowerCase() === r.name.toLowerCase()); if (!rm && +d.r !== 6) { rm = { id: store.newId('r'), name: r.name, art: r.art, at: Date.now() }; store.put('room', rm, true) }
    ui.ideas = true; const c = { id: store.newId('c'), ...ideaToChore(i, rm?.id || '', P.today()) }; store.put('chore', c); toast(`<b>${esc(c.title)}</b> added.`, [['Change it', () => choreForm(store.get(c.id))]]) },
  deep: () => { ui.deep = !ui.deep; draw() },
  deepidea: d => { const [title, a, n, size, note = ''] = DEEP[d.i], now = P.today();
    const c = { id: store.newId('c'), title, art: a, room: '', rep: { t: 'month', day: Math.min(28, +now.slice(8)), n }, size, note, start: now, who: [] };
    store.put('chore', c); toast(`<b>${esc(title)}</b> added: ${P.repText(c).toLowerCase()}.`, [['Change it', () => choreForm(store.get(c.id))]]) },
  checklist: d => checklistForm(+d.i),
  /* supplies */
  supply: d => supplyForm(d.id ? store.get(d.id) : null),
  addsupply: d => { store.put('supply', { id: store.newId('s'), name: d.name, art: d.art, low: false, at: Date.now() }) },
  addallsupplies: () => { const have = new Set(supplies().map(s => s.name.toLowerCase())), t = Date.now(); SUPPLIES.filter(([n]) => !have.has(n.toLowerCase())).forEach(([n, a], i) => store.put('supply', { id: store.newId('s'), name: n, art: a, low: false, at: t + i }, true)); store.commit() },
  runlow: d => { const s = store.get(d.id); store.put('supply', { ...s, low: true, by: me()?.id || null }); toast(`<b>${esc(s.name)}</b> is on the shopping list.`) },
  bought: d => { const s = store.get(d.id); store.put('supply', { ...s, low: false, by: null }); toast(`<b>${esc(s.name)}</b> stocked up.`, [['Undo', () => store.put('supply', s)]]) },
  gotall: () => { const low = supplies().filter(s => s.low); low.forEach(s => store.put('supply', { ...s, low: false, by: null }, true)); store.commit(); toast('All stocked up.', [['Undo', () => { low.forEach(s => store.put('supply', s, true)); store.commit() }]]) },
  copylist: async () => { const text = 'Shopping list\n' + supplies().filter(s => s.low).map(s => '• ' + s.name).join('\n'); try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into a message.') } catch (e) { toast('Couldn’t copy on this device.') } },
  delsupply: d => { const s = store.get(d.id); store.del(d.id); shut(); toast(`<b>${esc(s.name)}</b> removed.`, [['Undo', () => store.put('supply', s)]]) },
  /* the 15-minute tidy */
  sprint: () => { ui.sprint = null; location.hash = 'sprint' },
  sprintgo: () => { ui.sprint = { end: Date.now() + SPRINT, paused: null, queue: sprintQueue(), done: 0, stars: 0, over: false }; if (location.hash !== '#sprint') location.hash = 'sprint'; else draw() },
  sprintdone: (d, el) => { const s = ui.sprint, t = s.queue.find(x => taskOf(x)), job = taskOf(t); bubbles(el);
    s.done++; s.stars += job.stars; s.queue = s.queue.filter(x => x !== t);
    if (t.quick == null) tick(t.id, t.day, me()?.id); else draw() },
  sprintskip: () => { const s = ui.sprint, t = s.queue.find(x => taskOf(x)); s.queue = [...s.queue.filter(x => x !== t), t]; s.skipped = (s.skipped || 0) + 1; if (s.skipped > 30) s.over = true; draw() },
  sprintpause: () => { const s = ui.sprint; if (s.paused != null) { s.end = Date.now() + s.paused; s.paused = null } else s.paused = left(); draw() },
  sprintstop: () => { const s = ui.sprint; s.paused = left(); s.over = true; draw() },
  fair: d => { ui.fair = +d.n; draw() },
  back: (d, el) => { const id = el.closest('form').dataset.id, m = store.get(id); store.put('member', { ...m, away: null }); shut(); toast(`Welcome back, ${esc(m.name)}!`) },
  delchore: d => removeChore(d.id),
  pause: d => { const c = store.get(d.id); store.put('chore', { ...c, paused: !c.paused }); shut() },
  member: d => memberForm(d.id ? store.get(d.id) : null),
  delmember: d => { const m = store.get(d.id); ask(`Remove ${esc(m.name)}?`, 'Their chores stay on the list for anyone to do. Their stars are lost.', 'Remove', () => { store.del(d.id, true); if (store.me === d.id) store.setMe(members()[0]?.id || null); store.commit() }) },
  setme: d => { shut(); store.setMe(d.id) }, iam: () => iam(),
  room: d => { const r = d.id ? store.get(d.id) : { name: '', art: 'window' }; open(d.id ? 'Change room' : 'New room', `<form data-form="room" data-id="${d.id || ''}"><label>Name<input name="name" required maxlength="40" value="${esc(r.name)}" ${d.id ? '' : 'autofocus'}></label><fieldset><legend>Picture</legend>${pics('art', ARTS, r.art, art)}</fieldset><div class="row end">${d.id ? `<button type="button" class="link red" data-act="delroom" data-id="${d.id}">Remove</button>` : ''}<button class="btn">${d.id ? 'Save' : 'Add room'}</button></div></form>`) },
  delroom: d => { const r = store.get(d.id); store.del(d.id); shut(); toast(`<b>${esc(r.name)}</b> removed. Its chores are under Anywhere.`, [['Undo', () => store.put('room', r)]]) },
  treat: d => { const t = d.id ? store.get(d.id) : { name: '', cost: 50 }; open(d.id ? 'Change treat' : 'New treat', `<form data-form="treat" data-id="${d.id || ''}"><label>What’s the treat?<input name="name" required maxlength="60" value="${esc(t.name)}" placeholder="Choose the film" ${d.id ? '' : 'autofocus'}></label><label>How many stars?<input name="cost" type="number" min="1" max="9999" required value="${+t.cost}"></label><div class="row end">${d.id ? `<button type="button" class="link red" data-act="deltreat" data-id="${d.id}">Remove</button>` : ''}<button class="btn">${d.id ? 'Save' : 'Add treat'}</button></div></form>`) },
  deltreat: d => { const t = store.get(d.id); store.del(d.id); shut(); toast(`<b>${esc(t.name)}</b> removed.`, [['Undo', () => store.put('treat', t)]]) },
  claim: d => { const t = store.get(d.id), m = me() || members()[0]; if (!t || purse(m.id) < t.cost) return; const id = store.newId('x'); store.put('claim', { id, name: t.name, cost: t.cost, by: m.id, at: Date.now() }); toast(`Enjoy: <b>${esc(t.name)}</b>!`, [['Undo', () => store.del(id)]]) },
  unclaim: d => store.del(d.id),
  save: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.dump()], { type: 'application/json' })); a.download = `tidy-day-${P.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) },
  install: async () => { const x = installPrompt; installPrompt = null; await x?.prompt(); draw() },
  nextbuddy: d => { keepSetup(); const n = ui.setup.names[d.i], k = BUDDIES.indexOf(n.buddy) + 1; n.buddy = BUDDIES[k % BUDDIES.length]; draw(); $(`[data-act="nextbuddy"][data-i="${d.i}"]`).focus() },
  morenames: () => { keepSetup(); const k = ui.setup.names.length; ui.setup.names.push({ name: '', buddy: BUDDIES[k % BUDDIES.length], color: COLORS[k % COLORS.length] }); draw(); $(`[name="n${k}"]`).focus() },
  havecode: () => { location.hash = 'home' }, othermail: () => { ui.mail = ''; draw() },
  signout: () => net(async () => { await sync.now(); await cloud.signOut(); ui.mail = '' }),
  usehouse: () => net(async () => { await sync.useHouse(); joined() }),
  copycode: async d => { try { await navigator.clipboard.writeText(d.code); toast('Invite code copied.') } catch (e) { toast('Couldn’t copy. Select the code and copy it by hand.') } },
  newcode: () => ask('Make a new invite code?', 'The old one stops working. People already here stay.', 'Make a new code', () => net(async () => { const c = await cloud.newCode(); store.setHouse({ ...store.house, invite_code: c }) })),
  kick: d => ask(`Remove ${esc(d.name)}?`, 'They keep a copy of the list but stop getting changes. The invite code changes too.', 'Remove', () => net(async () => { await cloud.removePerson(d.id); store.setHouse(await cloud.myHouse()) })),
  leave: () => ask('Leave this household?', (store.house.people || []).length > 1 ? 'You keep a copy on this device, but changes are no longer shared.' : 'You’re the only one here, so the shared list is deleted. You keep the copy on this device.', 'Leave', () => net(() => sync.leave()))
};
const joined = () => { if (members().length) { if (!me()) iam('Welcome! Who are you?') } };
function keepSetup() { const f = $('form.setup'); ui.setup.names.forEach((n, i) => n.name = f['n' + i].value); ui.setup.rooms = ROOMS.map((_, i) => i).filter(i => f['r' + i].checked) }
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled) A[el.dataset.act]?.(el.dataset, el) });

const keep = (kind, f, extra) => { const id = f.dataset.id, old = id ? store.get(id) : null; const obj = { at: Date.now(), ...old, ...extra, id: id || store.newId(kind[0]) }; store.put(kind, obj); shut(); return obj };
const F = {
  setup: () => { keepSetup(); const now = P.today(), t = Date.now(), ids = [];
    ui.setup.names.filter(n => n.name.trim()).forEach((n, i) => { const id = store.newId('m'); ids.push(id); store.put('member', { ...n, name: n.name.trim(), id, at: t + i }, true) });
    ui.setup.rooms.forEach((ri, k) => { const r = ROOMS[ri], id = store.newId('r'); store.put('room', { id, name: r.name, art: r.art, at: t + k }, true);
      r.chores.slice(0, r.first).forEach((c, j) => store.put('chore', { id: store.newId('c'), ...ideaToChore(c, id, now, ids.length > 1 ? ids.map((_, x) => ids[(x + j + k) % ids.length]) : ids) }, true)) });
    location.hash = 'today'; store.setMe(ids[0]); store.commit(); ui.setup = null },
  chore: f => { const v = f.elements, k = v.kind.value, days = P.DAYS.map((_, i) => i).filter(i => v['d' + i].checked), err = $('.err', f);
    if (k === 'week' && !days.length) { err.hidden = false; err.textContent = 'Pick at least one day.'; return }
    const rep = { once: { t: 'once' }, daily: { t: 'days', n: 1 }, days: { t: 'days', n: +v.n.value }, week: { t: 'week', n: +v.wn.value, days }, month: { t: 'month', day: +v.mday.value, n: +v.mn.value } }[k];
    const picked = $$('[name=who]:checked', f).map(x => x.value), was = (store.get(f.dataset.id)?.who || []).filter(i => picked.includes(i));
    keep('chore', f, { title: v.title.value.trim(), art: v.art.value, room: v.room.value, rep, start: v.start.value, size: +v.size.value, note: v.note.value.trim(), who: [...was, ...picked.filter(i => !was.includes(i))] }) },
  member: f => { let away; if (f.afrom) { const a = f.afrom.value, b = f.ato.value || a;
      if (!a && f.ato.value) { const e = $('.awayset .err', f); e.hidden = false; e.textContent = 'Add the first day away too.'; return }
      if (a && b < a) { const e = $('.awayset .err', f); e.hidden = false; e.textContent = 'The last day can’t be before the first.'; return }
      away = a ? { from: a, to: b } : null }
    const m = keep('member', f, { name: f.name.value.trim(), buddy: f.buddy.value, color: f.color.value, ...(away !== undefined ? { away } : {}) }); if (!me()) store.setMe(m.id) },
  supply: f => keep('supply', f, { name: f.name.value.trim(), art: f.art.value, ...(f.dataset.id ? {} : { low: false }) }),
  checklist: f => { const i = +f.dataset.i, [name, , , list] = CHECKLISTS[i], day = f.day.value, who = $$('[name=who]:checked', f).map(x => x.value), t = Date.now();
    const picked = list.filter((_, j) => f['c' + j].checked);
    if (!picked.length || !day) return;
    const home = who.filter(id => !P.isAway(store.get(id), day)), helpers = home.length ? home : who;
    picked.forEach(([title, a, size], j) => store.put('chore', { id: store.newId('c'), title, art: a, room: '', rep: { t: 'once' }, size, note: `Part of: ${name}`, start: day, who: helpers.length ? [helpers[j % helpers.length]] : [], at: t + j }, true));
    store.commit(); shut(); toast(`${plural(picked.length, 'chore')} added for ${P.nice(day)}.`, [['See the week', () => { ui.week = Math.round(P.diffDays(P.monday(P.today()), P.monday(day)) / 7); location.hash = 'week' }]]) },
  room: f => keep('room', f, { name: f.name.value.trim(), art: f.art.value }),
  treat: f => keep('treat', f, { name: f.name.value.trim(), cost: Math.round(+f.cost.value) }),
  mail: f => net(async () => { const m = f.email.value.trim(); await cloud.sendCode(m); ui.mail = m }),
  code: f => net(async () => { await cloud.verifyCode(ui.mail, f.code.value.replace(/\s/g, '')); ui.mail = '' }),
  create: f => net(async () => { await sync.create(f.name.value.trim(), me()?.name || 'Me'); toast('Shared. Send the invite code to your household.') }),
  join: f => { const go = () => net(async () => { await sync.join(f.code.value, me()?.name || cloud.user.email.split('@')[0].slice(0, 40)); joined() }); store.empty ? go() : ask('Replace the list on this device?', 'Joining swaps it for the shared one. Save a copy first if you want to keep it.', 'Join', go) }
};
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; for (const i of $$('input[required]:not([type=number],[type=date])', f)) if (!i.value.trim()) { i.value = ''; i.reportValidity(); return } F[f.dataset.form]?.(f) });
document.addEventListener('change', async e => {
  if (e.target.name === 'kind') e.target.form.dataset.kind = e.target.value;
  if (e.target.id === 'restore' && e.target.files[0]) try { store.restore(await e.target.files[0].text()); toast('Your copy is back.') } catch (x) { toast('That file isn’t a Tidy Day copy.') }
});
function bubbles(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const b = el.getBoundingClientRect();
  for (let i = 0; i < 9; i++) { const s = document.createElement('i'); s.className = 'bub'; s.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px;--x:${(Math.random() - .5) * 120}px;--y:${-60 - Math.random() * 90}px;--s:${8 + Math.random() * 16}px;animation-delay:${i * 35}ms`; document.body.append(s); setTimeout(() => s.remove(), 1400) }
}

/* ---------- start ---------- */
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (view() === 'home') draw() });
addEventListener('hashchange', draw);
addEventListener('storage', e => { if (e.key === 'tidyDay1') store.reload() });
store.on(why => { draw(); if (why === 'edit') sync.soon() });
const wake = () => { if (P.today() !== seenDay) { seenDay = P.today(); draw() } sync.now() };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() });
addEventListener('online', () => store.house ? sync.now() : sync.start()); setInterval(() => { if (!document.hidden) wake() }, 60000);
draw();
cloud.onUser(() => sync.start().then(() => { joined(); draw() }));
cloud.init().then(() => cloud.user && sync.start().then(joined)).catch(e => toast(esc(e.message)));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
