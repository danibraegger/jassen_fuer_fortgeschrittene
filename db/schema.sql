-- ============================================================================
-- Jassen für Fortgeschrittene – Neon Postgres Schema
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Benutzerkonten (Selbstregistrierung ohne Admin)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_users_email on public.users (lower(email));

-- 2. Sessions (HttpOnly Cookie-Authentifizierung)
create table if not exists public.sessions (
  token_hash text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_user_id on public.sessions (user_id);
create index if not exists idx_sessions_expires_at on public.sessions (expires_at);

-- 3. Termine (Coiffeur-Jass)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Coiffeur-Jass' check (char_length(trim(title)) between 1 and 120),
  starts_at timestamptz not null,
  duration_minutes integer not null default 180 check (duration_minutes between 30 and 720),
  location text not null default '' check (char_length(location) <= 200),
  notes text not null default '' check (char_length(notes) <= 1000),
  max_participants integer not null default 4 check (max_participants between 2 and 8),
  status text not null default 'open' check (status in ('open', 'confirmed', 'cancelled')),
  confirmed_at timestamptz,
  invite_sent_at timestamptz,
  created_by uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_appointments_starts_at on public.appointments (starts_at asc);
create index if not exists idx_appointments_created_by on public.appointments (created_by);
create index if not exists idx_appointments_status on public.appointments (status);

-- 4. Zusagen & Absagen
create table if not exists public.appointment_responses (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  response text not null check (response in ('accepted', 'declined')),
  responded_at timestamptz not null default now(),
  unique (appointment_id, user_id)
);

create index if not exists idx_appointment_responses_appointment_id
  on public.appointment_responses (appointment_id);
create index if not exists idx_appointment_responses_user_id
  on public.appointment_responses (user_id);

-- 5. Jass-Spiele & Punkte (für Jahresrangliste)
create table if not exists public.jass_games (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  game_number integer not null default 1 check (game_number >= 1),
  played_at timestamptz not null default now(),
  created_by uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (appointment_id, game_number)
);

create index if not exists idx_jass_games_appointment_id on public.jass_games (appointment_id);
create index if not exists idx_jass_games_played_at on public.jass_games (played_at desc);

create table if not exists public.jass_scores (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.jass_games (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  points integer not null check (points >= 0 and points <= 100000),
  unique (game_id, user_id)
);

create index if not exists idx_jass_scores_game_id on public.jass_scores (game_id);
create index if not exists idx_jass_scores_user_id on public.jass_scores (user_id);
