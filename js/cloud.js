/* The only code that talks to Supabase: signing in and the shared household. */
import { CLOUD } from './config.js';
const ready = !!(CLOUD.url && CLOUD.anonKey && globalThis.supabase?.createClient);
let sb = null, user = null; const subs = new Set();
const client = () => sb ||= supabase.createClient(CLOUD.url, CLOUD.anonKey, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'tidyDayAuth' } });
function ok({ data, error }) {
  if (!error) return data;
  const missing = ['PGRST202', 'PGRST205', '42P01'].includes(error.code);
  throw Object.assign(Error(missing ? 'Sharing isn’t switched on yet: the Tidy Day tables still need adding to Supabase.' : /fetch/i.test(error.message) ? 'No connection right now' : error.message || 'The cloud didn’t answer'), { code: error.code });
}
export const cloud = {
  ready, get user() { return user }, onUser: f => subs.add(f),
  async init() {
    if (!ready) return;
    client().auth.onAuthStateChange((ev, session) => {
      const u = session?.user || null, changed = u?.id !== user?.id; user = u;
      if (changed) setTimeout(() => subs.forEach(f => f()), 0);
    });
    const q = new URLSearchParams(location.search), link = q.has('code') || q.has('error') || q.has('error_description');
    user = (await client().auth.getSession()).data.session?.user || null;
    if (link) history.replaceState(null, '', location.pathname + location.hash);
    if (link && !user) throw Error('That sign-in link didn’t work. Ask for a new email and type the code from it instead.');
  },
  sendCode: async email => ok(await client().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } })),
  verifyCode: async (email, token) => ok(await client().auth.verifyOtp({ email, token, type: 'email' })),
  signOut: async () => ok(await client().auth.signOut({ scope: 'local' })),

  async myHouse() {
    const mine = ok(await client().from('chores_people').select('owner,household_id').eq('user_id', user.id).maybeSingle());
    if (!mine) return null;
    const [h, p] = await Promise.all([
      client().from('chores_households').select('id,name,invite_code').eq('id', mine.household_id).single(),
      client().from('chores_people').select('user_id,name,owner').eq('household_id', mine.household_id).order('joined_at')]);
    return { ...ok(h), owner: mine.owner, people: ok(p) };
  },
  create: async (name, me) => ok(await client().rpc('chores_create', { p_name: name, p_me: me })),
  join: async (code, me) => ok(await client().rpc('chores_join', { p_code: code, p_me: me })),
  leave: async () => ok(await client().rpc('chores_leave')),
  newCode: async () => ok(await client().rpc('chores_new_code')),
  removePerson: async id => ok(await client().rpc('chores_remove_person', { p_user: id })),
  pull: async (house, rev) => ok(await client().from('chores_items').select('id,kind,data,deleted,client_updated_at,rev').eq('household_id', house).gt('rev', rev).order('rev').limit(1000)),
  push: async (house, rows) => ok(await client().rpc('chores_push', { p_house: house, p_rows: rows })),
  listen(house, f) {
    const ch = client().channel('chores-' + house).on('postgres_changes', { event: '*', schema: 'public', table: 'chores_items', filter: 'household_id=eq.' + house }, f).subscribe();
    return () => client().removeChannel(ch);
  }
};
