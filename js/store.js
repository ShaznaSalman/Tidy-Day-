/* Everything on the list, kept on this device. Each thing is one small item:
   {id, kind, data, del, u}  (u = when it was last changed, in ms).
   `dirty` holds the ids still to be sent to the shared household. */
const KEY = 'tidyDay1';
export function createStore(storage) {
  const blank = () => ({ items: {}, dirty: {}, rev: 0, house: null, me: null });
  let s = blank();
  const subs = new Set();
  const load = () => { try { s = { ...blank(), ...JSON.parse(storage.getItem(KEY) || '{}') } } catch (e) { s = blank() } };
  load();
  let full = false;
  const save = () => { try { storage.setItem(KEY, JSON.stringify(s)); full = false } catch (e) { full = true } };
  const tell = why => subs.forEach(f => f(why));
  const store = {
    get full() { return full }, get house() { return s.house }, get me() { return s.me }, get rev() { return s.rev },
    on: f => subs.add(f),
    reload() { load(); tell('tab') },
    newId: p => p + '_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), b => (b % 36).toString(36)).join(''),
    get: id => { const i = s.items[id]; return i && !i.del ? { id, ...i.data } : null },
    all: kind => Object.entries(s.items).filter(([, i]) => i.kind === kind && !i.del).map(([id, i]) => ({ id, ...i.data })),
    get empty() { return !Object.values(s.items).some(i => !i.del) },
    put(kind, obj, quiet) {
      const { id, ...data } = obj;
      s.items[id] = { kind, data, del: false, u: Math.max(Date.now(), (s.items[id]?.u || 0) + 1) }; s.dirty[id] = 1;
      if (!quiet) store.commit();
    },
    del(id, quiet) {
      const i = s.items[id]; if (!i) return;
      s.items[id] = { kind: i.kind, data: {}, del: true, u: Math.max(Date.now(), i.u + 1) }; s.dirty[id] = 1;
      if (!quiet) store.commit();
    },
    commit() { save(); tell('edit') },
    setMe(id) { s.me = id; save(); tell('me') },
    /* ---------- for sharing ---------- */
    outbox: n => Object.keys(s.dirty).slice(0, n).map(id => ({ id, ...s.items[id] })),
    get waiting() { return Object.keys(s.dirty).length },
    /* sent: {id: u} for rows this answer belongs to */
    take(rows, rev, sent = {}) {
      let changed = false;
      for (const r of rows) {
        const mine = s.items[r.id], u = Date.parse(r.client_updated_at);
        if (s.dirty[r.id] && mine && mine.u !== sent[r.id] && mine.u > u) continue;   /* edited here since: send that next */
        delete s.dirty[r.id];
        const next = { kind: r.kind, data: r.data, del: r.deleted, u };
        if (JSON.stringify(mine) !== JSON.stringify(next)) { s.items[r.id] = next; changed = true }
      }
      if (rev > s.rev) s.rev = rev;
      save(); if (changed) tell('cloud');
    },
    setHouse(h) { s.house = h; save(); tell('house') },
    /* start sharing what is here: everything gets sent */
    shareAll(h) { s.house = h; s.rev = 0; s.dirty = Object.fromEntries(Object.keys(s.items).map(id => [id, 1])); save(); tell('house') },
    /* swap what is here for another household's list */
    adopt(h) { s = { ...blank(), house: h }; save(); tell('house') },
    unlink() { s.house = null; s.rev = 0; save(); tell('house') },
    wipe() { s = blank(); save(); tell('house') },
    dump: () => JSON.stringify({ app: 'tidy-day', items: s.items, me: s.me }, null, 1),
    restore(text) {
      const d = JSON.parse(text);
      if (d.app !== 'tidy-day' || !d.items || typeof d.items !== 'object') throw Error('That isn’t a Tidy Day copy');
      for (const [id, i] of Object.entries(d.items)) if (/^[\w-]{1,80}$/.test(id) && i && !i.del && i.data && typeof i.data === 'object' && ['member', 'room', 'chore', 'done', 'treat', 'claim', 'supply'].includes(i.kind)) store.put(i.kind, { ...i.data, id }, true);
      if (d.me && s.items[d.me]) s.me = d.me;
      store.commit();
    }
  };
  return store;
}
