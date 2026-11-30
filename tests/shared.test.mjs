// The real database file in an in-memory Postgres, with the real store and sync code on
// several pretend devices: who can see what, and whether two people end up with the same list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createStore } from '../js/store.js';
import { createSync } from '../js/sync.js';
const root = new URL('../', import.meta.url), db = new PGlite();
await db.exec(readFileSync(new URL('tests/supabase-stub.sql', root), 'utf8'));
const sql = readFileSync(new URL('supabase/migrations/20261220000000_chores.sql', root), 'utf8');
await db.exec(sql); await db.exec(sql);   // safe to run twice
const U = n => `${n}1111111-1111-4111-8111-111111111111`, A = U(1), B = U(2), C = U(3), D = U(4);
for (const u of [A, B, C, D]) await db.query('insert into auth.users (id, email) values ($1, $2)', [u, u[0] + '@example.com']);
let q = Promise.resolve();   // one request at a time: the role is per connection
const as = (user, text, params = []) => q = q.catch(() => {}).then(async () => {
  await db.exec(user ? `set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);` : `set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try { return (await db.query(text, params)).rows } finally { await db.exec('reset role') }
});
const one = async p => Object.values((await p)[0])[0];
const iso = r => ({ ...r, rev: Number(r.rev), client_updated_at: new Date(r.client_updated_at).toISOString() });
function device(user) {
  const mem = {}, net = { down: false }, go = p => net.down ? Promise.reject(Error('No connection right now')) : p();
  const store = createStore({ getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v } });
  const cloud = {
    user: { id: user },
    myHouse: () => go(async () => { const [h] = await as(user, 'select h.*, p.owner from public.chores_households h join public.chores_people p on p.household_id = h.id where p.user_id = $1', [user]); return h || null }),
    create: (n, me) => go(() => one(as(user, 'select public.chores_create($1,$2)', [n, me]))),
    join: (c, me) => go(() => one(as(user, 'select public.chores_join($1,$2)', [c, me]))),
    leave: () => go(() => as(user, 'select public.chores_leave()')),
    pull: (h, rev) => go(async () => (await as(user, 'select * from public.chores_items where household_id=$1 and rev>$2 order by rev limit 1000', [h, rev])).map(iso)),
    push: (h, rows) => go(async () => (await as(user, 'select * from public.chores_push($1,$2::jsonb)', [h, JSON.stringify(rows)])).map(iso))
  };
  return { store, net, cloud, sync: createSync({ store, cloud }) };
}
const a = device(A), b = device(B), c = device(C);

test('one person shares their list and another joins with the code', async () => {
  a.store.put('member', { id: 'm_a', name: 'Amma' }); a.store.put('chore', { id: 'c_1', title: 'Sweep' });
  await a.sync.create('Our home', 'Amma'); assert.equal(a.store.waiting, 0);
  const code = a.store.house.invite_code; assert.match(code, /^[A-HJKMNP-Z2-9]{10}$/);
  await b.sync.join(code.slice(0, 5).toLowerCase() + '-' + code.slice(5), 'Nimal');
  assert.equal(b.store.get('c_1').title, 'Sweep'); assert.equal(b.sync.status.state, 'ok');
  await assert.rejects(c.sync.join('WRONGCODE2', 'X'), /does not match/);
  await assert.rejects(b.sync.create('Second', 'N'), /already in a household/);
});
test('changes travel both ways, including ticks made offline and removed chores', async () => {
  b.net.down = true; b.store.put('done', { id: 'd_c_1_2026-12-18', by: 'm_a' }); await b.sync.now();
  assert.equal(b.sync.status.state, 'waiting'); assert.equal(b.store.waiting, 1);
  b.net.down = false; await b.sync.now(); await a.sync.now();
  assert.ok(a.store.get('d_c_1_2026-12-18'));
  a.store.del('c_1'); await a.sync.now(); await b.sync.now(); assert.equal(b.store.get('c_1'), null);
});
test('when two people edit the same chore the newest edit wins on both', async () => {
  a.store.put('chore', { id: 'c_2', title: 'from A' }); await new Promise(r => setTimeout(r, 5)); b.store.put('chore', { id: 'c_2', title: 'from B, later' });
  await b.sync.now(); await a.sync.now(); await b.sync.now();
  assert.equal(a.store.get('c_2').title, 'from B, later'); assert.equal(b.store.get('c_2').title, 'from B, later'); assert.equal(a.store.waiting, 0);
});
test('a device with a clock far ahead still settles', async () => {
  const real = Date.now; Date.now = () => real() + 864e5 * 400;
  b.store.put('chore', { id: 'c_3', title: 'future' }); Date.now = real;
  await b.sync.now(); assert.equal(b.store.waiting, 0);
  await new Promise(r => setTimeout(r, 5)); await a.sync.now(); a.store.put('chore', { id: 'c_3', title: 'fixed' }); await a.sync.now(); await b.sync.now();
  assert.equal(b.store.get('c_3').title, 'fixed');
});
test('more than one page of items arrives whole', async () => {
  for (let i = 0; i < 1250; i++) a.store.put('done', { id: 'd_x_' + i, n: i }, true); a.store.commit();
  await a.sync.now(); await b.sync.now(); assert.equal(b.store.all('done').filter(d => d.id.startsWith('d_x_')).length, 1250);
});
test('outsiders and signed-out visitors can see and change nothing', async () => {
  const h = a.store.house.id;
  for (const t of ['households', 'people', 'items']) {
    assert.equal((await as(C, `select * from public.chores_${t}`)).length, 0);
    await assert.rejects(as(null, `select * from public.chores_${t}`), /permission denied/);
    await assert.rejects(as(B, `delete from public.chores_${t}`), /permission denied/);
  }
  await assert.rejects(as(C, `select * from public.chores_push($1,'[]')`, [h]), /not in this household/);
  await assert.rejects(as(null, `select public.chores_join('x','y')`), /permission denied/);
  await assert.rejects(as(B, `insert into public.chores_people (household_id,user_id,name) values ($1,$2,'x')`, [h, C]), /permission denied/);
  await assert.rejects(as(B, 'select public.chores_new_code()'), /Only the person/);
  await assert.rejects(as(B, 'select public.chores_remove_person($1)', [A]), /Only the person/);
});
test('a device that already has its own list is asked before anything is replaced', async () => {
  const b2 = device(B); b2.store.put('chore', { id: 'c_own', title: 'mine' });
  await b2.sync.start(); assert.equal(b2.sync.status.state, 'choose'); assert.ok(b2.store.get('c_own'));
  await b2.sync.useHouse(); assert.equal(b2.store.get('c_own'), null); assert.equal(b2.store.get('c_2').title, 'from B, later');
});
test('someone removed stops receiving, keeps their copy, and the old code dies', async () => {
  const old = (await a.cloud.myHouse()).invite_code;
  await as(A, 'select public.chores_remove_person($1)', [B]);
  b.store.put('chore', { id: 'c_9', title: 'x' }); await b.sync.now();
  assert.equal(b.store.house, null); assert.equal(b.sync.status.state, 'off'); assert.ok(b.store.get('c_2'));
  await assert.rejects(b.sync.join(old, 'N'), /does not match/);
});
test('when the owner leaves someone else takes over, and an empty household disappears', async () => {
  await as(D, 'select public.chores_join($1,$2)', [(await a.cloud.myHouse()).invite_code, 'Dila']);
  await a.sync.leave();
  assert.equal(await one(as(D, 'select owner from public.chores_people')), true);
  await db.query('delete from auth.users where id=$1', [D]);
  for (const t of ['households', 'people', 'items']) assert.equal((await db.query(`select * from public.chores_${t}`)).rows.length, 0);
});
