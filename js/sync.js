/* Keeps this device and the shared household the same: send what changed here, then fetch
   what changed elsewhere. `cloud` is passed in, so tests can use a pretend one. */
export function createSync({ store, cloud, onStatus = () => {} }) {
  let running = null, again = false, stop = null, timer = null;
  const st = { state: 'off', error: '', other: null };       /* off | ok | busy | waiting | choose */
  const set = (state, error = '') => { st.state = state; st.error = error; onStatus(st) };

  async function pull(house) {
    for (;;) {
      const rows = await cloud.pull(house, store.rev);
      if (store.house?.id !== house) return;
      if (rows.length) store.take(rows, rows.at(-1).rev);
      if (rows.length < 1000) return;
    }
  }
  async function round() {
    const house = store.house?.id; if (!house || !cloud.user) return;
    for (let out; (out = store.outbox(200)).length;) {
      const sent = Object.fromEntries(out.map(i => [i.id, i.u]));
      const rows = await cloud.push(house, out.map(i => ({ id: i.id, kind: i.kind, data: i.data, deleted: i.del, client_updated_at: new Date(i.u).toISOString() })));
      if (store.house?.id !== house) return;
      store.take(rows, 0, sent);
    }
    await pull(house);
  }
  const sync = {
    status: st,
    now() {
      if (!store.house || !cloud.user || st.state === 'choose') return Promise.resolve();
      if (running) { again = true; return running }
      set('busy');
      return running = (async () => {
        try { do { again = false; await round() } while (again); set('ok') }
        catch (e) { if (e.code === '42501') { await sync.start().catch(() => {}) } else set('waiting', e.message) }
        finally { running = null }
      })();
    },
    soon() { clearTimeout(timer); timer = setTimeout(() => sync.now(), 600) },
    listen() { stop?.(); stop = store.house && cloud.user && cloud.listen ? cloud.listen(store.house.id, () => sync.soon()) : null },
    /* after signing in, or when the page opens: is this account in a household? */
    async start() {
      if (!cloud.user) { stop?.(); stop = null; set('off'); return }
      let h; try { h = await cloud.myHouse() } catch (e) { set('waiting', e.message); return }
      if (!h) { if (store.house) store.unlink(); stop?.(); stop = null; set('off'); return }
      if (store.house && store.house.id === h.id) store.setHouse(h);
      else if (store.empty) store.adopt(h);
      else { st.other = h; set('choose'); return }
      st.state = 'ok'; sync.listen(); await (running ? null : sync.now());
    },
    async create(name, me) { await cloud.create(name, me); store.shareAll(await cloud.myHouse()); st.state = 'ok'; sync.listen(); await sync.now() },
    async join(code, me) { await cloud.join(code, me); await sync.useHouse() },
    /* replace what is on this device with the household's list */
    async useHouse() { store.adopt(await cloud.myHouse()); st.other = null; st.state = 'ok'; sync.listen(); await sync.now() },
    async leave() { await cloud.leave(); store.unlink(); st.other = null; stop?.(); stop = null; set('off') }
  };
  return sync;
}
