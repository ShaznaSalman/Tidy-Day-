-- Tidy Day: shared households and their chores.
-- Run this in the Supabase project made for Tidy Day.
-- Safe to run more than once.

create table if not exists public.chores_households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

-- who can open which household (one household per account)
create table if not exists public.chores_people (
  household_id uuid not null references public.chores_households (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  owner boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- everything on the list: people, rooms, chores, ticks, treats
create sequence if not exists public.chores_rev;
create table if not exists public.chores_items (
  household_id uuid not null references public.chores_households (id) on delete cascade,
  id text not null constraint chores_items_id check (id ~ '^[A-Za-z0-9_-]{1,80}$'),
  kind text not null constraint chores_items_kind check (kind in ('member','room','chore','done','treat','claim')),
  data jsonb not null default '{}' constraint chores_items_data check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8000),
  deleted boolean not null default false,
  client_updated_at timestamptz not null,
  rev bigint not null,
  primary key (household_id, id)
);
create index if not exists chores_items_rev on public.chores_items (household_id, rev);

-- ---------- who may see what ----------
create or replace function public.chores_is_member(p_house uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.chores_people where household_id = p_house and user_id = auth.uid()) $$;

alter table public.chores_households enable row level security;
alter table public.chores_people enable row level security;
alter table public.chores_items enable row level security;

drop policy if exists "members see their household" on public.chores_households;
create policy "members see their household" on public.chores_households for select to authenticated using (public.chores_is_member(id));
drop policy if exists "members see each other" on public.chores_people;
create policy "members see each other" on public.chores_people for select to authenticated using (public.chores_is_member(household_id));
drop policy if exists "members see the list" on public.chores_items;
create policy "members see the list" on public.chores_items for select to authenticated using (public.chores_is_member(household_id));

-- reading only: every change goes through the functions below
revoke all on public.chores_households, public.chores_people, public.chores_items from public, anon, authenticated;
revoke all on sequence public.chores_rev from public, anon, authenticated;
grant select on public.chores_households, public.chores_people, public.chores_items to authenticated;

-- ---------- helpers ----------
-- 10 characters without look-alikes (no 0/O, 1/I/L)
create or replace function public.chores_make_code() returns text
language plpgsql volatile set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; h text; c text := ''; i int;
begin
  h := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  -- skip the two fixed places in each uuid (13th and 17th) by using only its first 12 characters
  for i in 0..9 loop
    if i = 5 then h := substr(h, 33); end if;
    c := c || substr(a, 1 + (('x' || substr(h, 1 + (i % 5) * 2, 2))::bit(8)::int % 31), 1);
  end loop;
  return c;
end $$;

-- an empty household is removed; one left without an owner gets its longest-standing member
create or replace function public.chores_after_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chores_people where household_id = old.household_id) then
    delete from public.chores_households where id = old.household_id;
  elsif not exists (select 1 from public.chores_people where household_id = old.household_id and owner) then
    update public.chores_people set owner = true where user_id =
      (select user_id from public.chores_people where household_id = old.household_id order by joined_at, user_id limit 1);
  end if;
  return null;
end $$;
drop trigger if exists chores_after_leave on public.chores_people;
create trigger chores_after_leave after delete on public.chores_people for each row execute function public.chores_after_leave();

-- ---------- what the app can do ----------
create or replace function public.chores_create(p_name text, p_me text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.chores_people where user_id = auth.uid()) then raise exception 'You are already in a household'; end if;
  insert into public.chores_households (name, invite_code) values (btrim(p_name), public.chores_make_code()) returning id into v_id;
  insert into public.chores_people (household_id, user_id, name, owner) values (v_id, auth.uid(), btrim(p_me), true);
  return v_id;
end $$;

create or replace function public.chores_join(p_code text, p_me text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.chores_people where user_id = auth.uid()) then raise exception 'You are already in a household'; end if;
  select id into v_id from public.chores_households
    where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  if v_id is null then raise exception 'That invite code does not match any household'; end if;
  if (select count(*) from public.chores_people where household_id = v_id) >= 30 then raise exception 'That household is full'; end if;
  insert into public.chores_people (household_id, user_id, name) values (v_id, auth.uid(), btrim(p_me));
  return v_id;
end $$;

create or replace function public.chores_leave() returns void
language sql security definer set search_path = '' as
$$ delete from public.chores_people where user_id = auth.uid() $$;

create or replace function public.chores_remove_person(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_house uuid;
begin
  select household_id into v_house from public.chores_people where user_id = auth.uid() and owner;
  if v_house is null then raise exception 'Only the person who runs the household can do that'; end if;
  delete from public.chores_people where household_id = v_house and user_id = p_user;
  -- the old code stops working, so they can't walk straight back in
  update public.chores_households set invite_code = public.chores_make_code() where id = v_house;
end $$;

