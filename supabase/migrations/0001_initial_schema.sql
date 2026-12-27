-- ============================================================================
-- Coiffeur-Jass Terminfindung – Initial Database Schema & RLS Policies
-- ============================================================================
-- Ausführen im Supabase SQL Editor oder via `supabase db push`

-- 1. Profiles (synchronisiert mit auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Authenticated users can view all profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Trigger: Profil automatisch erstellen, wenn sich ein Benutzer registriert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(new.email, 'Spieler'), '@', 1)
  );

  insert into public.profiles (id, display_name, email)
  values (new.id, left(v_name, 80), coalesce(new.email, ''))
  on conflict (id) do update
    set display_name = excluded.display_name,
        email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 2. Appointments (Terminvorschläge)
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
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_appointments_starts_at on public.appointments (starts_at asc);
create index if not exists idx_appointments_created_by on public.appointments (created_by);
create index if not exists idx_appointments_status on public.appointments (status);

alter table public.appointments enable row level security;

create policy "Authenticated users can view appointments"
  on public.appointments for select
  to authenticated
  using (true);

create policy "Authenticated users can create appointments"
  on public.appointments for insert
  to authenticated
  with check ((select auth.uid()) = created_by);

create policy "Creators can update their own appointments"
  on public.appointments for update
  to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);

create policy "Creators can delete their own appointments"
  on public.appointments for delete
  to authenticated
  using ((select auth.uid()) = created_by);


-- 3. Appointment Responses (Zusagen & Absagen)
create table if not exists public.appointment_responses (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  response text not null check (response in ('accepted', 'declined')),
  responded_at timestamptz not null default now(),
  unique (appointment_id, user_id)
);

create index if not exists idx_appointment_responses_appointment_id
  on public.appointment_responses (appointment_id);
create index if not exists idx_appointment_responses_user_id
  on public.appointment_responses (user_id);

alter table public.appointment_responses enable row level security;

create policy "Authenticated users can view all responses"
  on public.appointment_responses for select
  to authenticated
  using (true);

-- Direkte Writes auf appointment_responses sind nicht nötig – alle Zusagen/Absagen
-- laufen atomar über die RPC-Funktion `respond_to_appointment`, damit die 4er-Grenze
-- auch bei gleichzeitigen Klicks (Race Conditions) garantiert eingehalten wird.


-- 4. Atomare RPC-Funktion für Zusage / Absage mit 4-Spieler-Sperre
create or replace function public.respond_to_appointment(
  p_appointment_id uuid,
  p_response text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_appt public.appointments%rowtype;
  v_existing text;
  v_accepted_count integer;
  v_just_confirmed boolean := false;
begin
  if v_user_id is null then
    raise exception 'Nicht angemeldet.';
  end if;

  if p_response not in ('accepted', 'declined', 'clear') then
    raise exception 'Ungültige Antwort: %', p_response;
  end if;

  -- Zeile sperren, um gleichzeitige 4./5. Zusagen sicher zu verhindern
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

  -- Sobald 4 Personen zugesagt haben, ist der Termin fixiert & nicht mehr auswählbar
  if v_appt.status = 'confirmed' then
    raise exception 'Dieser Termin ist bereits vollständig besetzt (4/4) und nicht mehr auswählbar.';
  end if;

  select response
  into v_existing
  from public.appointment_responses
  where appointment_id = p_appointment_id
    and user_id = v_user_id;

  if p_response = 'clear' then
    delete from public.appointment_responses
    where appointment_id = p_appointment_id
      and user_id = v_user_id;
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
    values (p_appointment_id, v_user_id, p_response, now())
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

revoke all on function public.respond_to_appointment(uuid, text) from public;
revoke all on function public.respond_to_appointment(uuid, text) from anon;
grant execute on function public.respond_to_appointment(uuid, text) to authenticated;


-- 5. RPC zum Markieren, dass die Kalendereinladungen verschickt wurden
create or replace function public.mark_appointment_invite_sent(
  p_appointment_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_participant boolean;
begin
  if v_user_id is null then
    raise exception 'Nicht angemeldet.';
  end if;

  select exists (
    select 1
    from public.appointment_responses
    where appointment_id = p_appointment_id
      and user_id = v_user_id
      and response = 'accepted'
  ) or exists (
    select 1
    from public.appointments
    where id = p_appointment_id
      and created_by = v_user_id
  )
  into v_is_participant;

  if not v_is_participant then
    raise exception 'Keine Berechtigung.';
  end if;

  update public.appointments
  set invite_sent_at = now()
  where id = p_appointment_id
    and status = 'confirmed'
    and invite_sent_at is null;
end;
$$;

revoke all on function public.mark_appointment_invite_sent(uuid) from public;
revoke all on function public.mark_appointment_invite_sent(uuid) from anon;
grant execute on function public.mark_appointment_invite_sent(uuid) to authenticated;

-- 6. Jass-Resultate (Spiele & Punkte pro Spieler für die Jahresrangliste)
create table if not exists public.jass_games (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  game_number integer not null default 1 check (game_number >= 1),
  played_at timestamptz not null default now(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (appointment_id, game_number)
);

create index if not exists idx_jass_games_appointment_id on public.jass_games (appointment_id);
create index if not exists idx_jass_games_played_at on public.jass_games (played_at desc);

alter table public.jass_games enable row level security;

create policy "Authenticated users can view jass games"
  on public.jass_games for select
  to authenticated
  using (true);

create policy "Authenticated users can create jass games"
  on public.jass_games for insert
  to authenticated
  with check ((select auth.uid()) = created_by);

create policy "Creators can delete jass games"
  on public.jass_games for delete
  to authenticated
  using ((select auth.uid()) = created_by);

create table if not exists public.jass_scores (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.jass_games (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  points integer not null check (points >= 0 and points <= 100000),
  unique (game_id, user_id)
);

create index if not exists idx_jass_scores_game_id on public.jass_scores (game_id);
create index if not exists idx_jass_scores_user_id on public.jass_scores (user_id);

alter table public.jass_scores enable row level security;

create policy "Authenticated users can view jass scores"
  on public.jass_scores for select
  to authenticated
  using (true);

create policy "Authenticated users can insert jass scores"
  on public.jass_scores for insert
  to authenticated
  with check (
    exists (
      select 1 from public.jass_games g
      where g.id = game_id and g.created_by = (select auth.uid())
    )
  );

-- 7. Grants für exposed Data API (Supabase Best Practice)
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.appointments to authenticated;
grant select on public.appointment_responses to authenticated;
grant select, insert, delete on public.jass_games to authenticated;
grant select, insert, delete on public.jass_scores to authenticated;
