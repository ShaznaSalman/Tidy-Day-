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

