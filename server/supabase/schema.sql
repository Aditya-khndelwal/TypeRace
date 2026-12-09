-- TypeRace Postgres Schema for Supabase
-- Run this in the Supabase SQL Editor before running `npm run seed`.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  email text not null unique,
  password_hash text not null,
  role text not null default 'RACER' check (role in ('RACER', 'ADMIN')),
  is_banned boolean not null default false,
  settings jsonb not null default '{"theme": "dark", "sound": false}'::jsonb,
  stats jsonb not null default '{"races": 0, "avgWpm": 0, "bestWpm": 0, "avgAcc": 0}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.texts (
  id uuid primary key default gen_random_uuid(),
  body text not null,
  mode text not null check (mode in ('QUOTE', 'CODE', 'HINGLISH', 'NUMBERS')),
  source text not null default 'Community',
  length integer not null,
  difficulty text not null default 'MEDIUM' check (difficulty in ('EASY', 'MEDIUM', 'HARD')),
  status text not null default 'PENDING' check (status in ('PENDING', 'ACTIVE', 'DISABLED')),
  submitted_by uuid references public.users(id) on delete set null,
  times_raced integer not null default 0,
  top_run jsonb not null default '{"userId": null, "wpm": 0, "raceId": null}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_texts_mode_status on public.texts (mode, status);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  type text not null default 'PRIVATE' check (type in ('PUBLIC', 'PRIVATE')),
  host_id uuid references public.users(id) on delete set null,
  mode text not null default 'QUOTE' check (mode in ('QUOTE', 'CODE', 'HINGLISH', 'NUMBERS')),
  max_players integer not null default 8 check (max_players between 2 and 8),
  status text not null default 'WAITING' check (status in ('WAITING', 'COUNTDOWN', 'RUNNING', 'FINISHED')),
  current_race_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.races (
  id uuid primary key default gen_random_uuid(),
  room_id text not null,
  text_id uuid not null references public.texts(id) on delete cascade,
  mode text not null default 'QUOTE' check (mode in ('QUOTE', 'CODE', 'HINGLISH', 'NUMBERS')),
  start_at timestamptz not null,
  ended_at timestamptz,
  participants jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_races_start_at on public.races (start_at desc);
create index if not exists idx_races_participants_gin on public.races using gin (participants);

create table if not exists public.keystrokes (
  id uuid primary key default gen_random_uuid(),
  race_id uuid not null references public.races(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  keys jsonb not null default '[]'::jsonb,
  checksum text not null,
  is_personal_best boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (race_id, user_id)
);

create table if not exists public.personalbests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  text_id uuid not null references public.texts(id) on delete cascade,
  mode text not null default 'QUOTE' check (mode in ('QUOTE', 'CODE', 'HINGLISH', 'NUMBERS')),
  net_wpm numeric not null default 0,
  acc numeric not null default 0,
  race_id uuid not null references public.races(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, text_id)
);

create index if not exists idx_personalbests_mode_wpm on public.personalbests (mode, net_wpm desc);

create table if not exists public.keystats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  key text not null,
  presses integer not null default 0,
  errors integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);

create table if not exists public.flags (
  id uuid primary key default gen_random_uuid(),
  race_id uuid not null references public.races(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  reasons jsonb not null default '[]'::jsonb,
  scores jsonb not null default '{}'::jsonb,
  status text not null default 'OPEN' check (status in ('OPEN', 'CONFIRMED', 'DISMISSED')),
  reviewed_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_flags_status_created on public.flags (status, created_at desc);
