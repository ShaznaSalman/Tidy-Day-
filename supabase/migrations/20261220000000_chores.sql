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

