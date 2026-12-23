-- FitTracker Supabase Schema (Idempotent & Safe for Shared Projects)
-- Run in Supabase SQL Editor. Preserves any existing columns on public.profiles / public.gym_nutrition_logs.

-- 1. public.profiles (adds FitTracker daily goal columns if missing)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  daily_calorie_goal integer not null default 2200,
  daily_protein_goal integer not null default 150,
  daily_carbs_goal integer,
  daily_fats_goal integer,
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists daily_calorie_goal integer default 2200;
alter table public.profiles add column if not exists daily_protein_goal integer default 150;
alter table public.profiles add column if not exists daily_carbs_goal integer;
alter table public.profiles add column if not exists daily_fats_goal integer;
alter table public.profiles add column if not exists updated_at timestamptz default now();

alter table public.profiles enable row level security;

grant select, insert, update on public.profiles to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. public.gym_nutrition_logs
create table if not exists public.gym_nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_log_id text not null,
  log_date date not null,
  logged_at timestamptz not null default now(),
  meal_type text not null default 'Lunch',
  food_id text,
  food_name text not null,
  calories numeric(8, 2) not null default 0,
  protein numeric(8, 2) not null default 0,
  carbs numeric(8, 2) not null default 0,
  fats numeric(8, 2) not null default 0,
  logged_amount numeric(10, 2) not null default 1,
  base_amount numeric(10, 2) not null default 1,
  unit text not null default 'serving',
  category text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.gym_nutrition_logs add column if not exists client_log_id text;
alter table public.gym_nutrition_logs add column if not exists log_date date;
alter table public.gym_nutrition_logs add column if not exists logged_at timestamptz default now();
alter table public.gym_nutrition_logs add column if not exists meal_type text default 'Lunch';
alter table public.gym_nutrition_logs add column if not exists food_id text;
alter table public.gym_nutrition_logs add column if not exists food_name text;
alter table public.gym_nutrition_logs add column if not exists calories numeric(8, 2) default 0;
alter table public.gym_nutrition_logs add column if not exists protein numeric(8, 2) default 0;
alter table public.gym_nutrition_logs add column if not exists carbs numeric(8, 2) default 0;
alter table public.gym_nutrition_logs add column if not exists fats numeric(8, 2) default 0;
alter table public.gym_nutrition_logs add column if not exists logged_amount numeric(10, 2) default 1;
alter table public.gym_nutrition_logs add column if not exists base_amount numeric(10, 2) default 1;
alter table public.gym_nutrition_logs add column if not exists unit text default 'serving';
alter table public.gym_nutrition_logs add column if not exists category text;
alter table public.gym_nutrition_logs add column if not exists updated_at timestamptz default now();

-- Unique key for idempotent upsert & zero-duplicate migration
create unique index if not exists gym_nutrition_logs_user_client_log_uidx
  on public.gym_nutrition_logs (user_id, client_log_id);

-- Fast per-user date lookup (supports /?date=YYYY-MM-DD and daily views)
create index if not exists gym_nutrition_logs_user_date_idx
  on public.gym_nutrition_logs (user_id, log_date desc);

alter table public.gym_nutrition_logs enable row level security;

grant select, insert, update, delete on public.gym_nutrition_logs to authenticated;

drop policy if exists "gym_nutrition_logs_select_own" on public.gym_nutrition_logs;
create policy "gym_nutrition_logs_select_own"
  on public.gym_nutrition_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "gym_nutrition_logs_insert_own" on public.gym_nutrition_logs;
create policy "gym_nutrition_logs_insert_own"
  on public.gym_nutrition_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "gym_nutrition_logs_update_own" on public.gym_nutrition_logs;
create policy "gym_nutrition_logs_update_own"
  on public.gym_nutrition_logs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "gym_nutrition_logs_delete_own" on public.gym_nutrition_logs;
create policy "gym_nutrition_logs_delete_own"
  on public.gym_nutrition_logs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
