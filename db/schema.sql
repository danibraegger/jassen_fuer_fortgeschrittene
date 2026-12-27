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
  email_notifications boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.users
  add column if not exists email_notifications boolean not null default true;

create unique index if not exists idx_users_email_unique on public.users (lower(email));
create unique index if not exists idx_users_display_name_unique on public.users (lower(trim(display_name)));

-- 1b. Passwort-Reset-Tokens (1 Stunde gültig, gehasht gespeichert)
create table if not exists public.password_reset_tokens (
  token_hash text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_password_reset_tokens_user_id on public.password_reset_tokens (user_id);
create index if not exists idx_password_reset_tokens_expires_at on public.password_reset_tokens (expires_at);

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

-- 5b. Web-Push-Abos (PWA Push-Benachrichtigungen für iOS, Android & Desktop)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user_id on public.push_subscriptions (user_id);

-- 6. Atomare Funktion für Zusagen/Absagen mit 4-Spieler-Sperre (HTTP-kompatibel)
create or replace function public.respond_to_appointment_neon(
  p_appointment_id uuid,
  p_user_id uuid,
  p_response text
)
returns jsonb
language plpgsql
as $$
declare
  v_appt public.appointments%rowtype;
  v_existing text;
  v_accepted_count integer;
  v_just_confirmed boolean := false;
begin
  if p_response not in ('accepted', 'declined', 'clear') then
    raise exception 'Ungültige Antwort.';
  end if;

  select *
  into v_appt
  from public.appointments
  where id = p_appointment_id
  for update;

  if not found then
    raise exception 'Termin wurde nicht gefunden.';
  end if;

  if v_appt.status = 'cancelled' then
    raise exception 'Dieser Termin wurde abgesagt.';
  end if;

  if v_appt.status = 'confirmed' then
    raise exception 'Dieser Termin ist bereits vollständig besetzt (4/4) und nicht mehr auswählbar.';
  end if;

  select response
  into v_existing
  from public.appointment_responses
  where appointment_id = p_appointment_id
    and user_id = p_user_id;

  if p_response = 'clear' then
    delete from public.appointment_responses
    where appointment_id = p_appointment_id
      and user_id = p_user_id;
  else
    if p_response = 'accepted' and coalesce(v_existing, '') <> 'accepted' then
      select count(*)
      into v_accepted_count
      from public.appointment_responses
      where appointment_id = p_appointment_id
        and response = 'accepted';

      if v_accepted_count >= v_appt.max_participants then
        raise exception 'Dieser Termin ist bereits voll (%/%).', v_accepted_count, v_appt.max_participants;
      end if;
    end if;

    insert into public.appointment_responses (appointment_id, user_id, response, responded_at)
    values (p_appointment_id, p_user_id, p_response, now())
    on conflict (appointment_id, user_id) do update
      set response = excluded.response,
          responded_at = now();
  end if;

  select count(*)
  into v_accepted_count
  from public.appointment_responses
  where appointment_id = p_appointment_id
    and response = 'accepted';

  if v_accepted_count >= v_appt.max_participants then
    update public.appointments
    set status = 'confirmed',
        confirmed_at = now()
    where id = p_appointment_id;
    v_just_confirmed := true;
  end if;

  return jsonb_build_object(
    'appointment_id', p_appointment_id,
    'status', case when v_just_confirmed then 'confirmed' else v_appt.status end,
    'accepted_count', v_accepted_count,
    'max_participants', v_appt.max_participants,
    'just_confirmed', v_just_confirmed
  );
end;
$$;
