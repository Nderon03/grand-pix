-- GRAND PIX lives in its own schema, `grandpix`, so it can share a Supabase project with another
-- app (it never touches the `public` schema). Moving it to its own project later = copy this schema.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

-- GRAND PIX — core schema.
-- Principles (same as BOOKED IT):
--  * Picks can only be made through submit_pick(), which enforces Parc Fermé on the server clock.
--  * Other people's picks are invisible until their section locks.
--  * Scores are derived (written only by the settle function, recomputed from scratch each time).
--  * Results come from timing data checked by rules (see result_reports + the settle function).
-- A weekend is split into sessions (sections). Each section locks at its own session's start and
-- has its own Push Lap and its own "Confirm picks".

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- ── Profiles ────────────────────────────────────────────────────────────────────────────────
create table grandpix.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'New racer' check (char_length(display_name) between 1 and 30),
  username citext not null unique check (username ~ '^[a-zA-Z0-9_]{3,20}$'),
  name_set boolean not null default false,
  is_admin boolean not null default false,
  spoiler_free boolean not null default true,
  push_token text,
  created_at timestamptz not null default now()
);

-- New accounts: username + name from sign-up (or Google's name); a free fallback username if needed.
create function grandpix.handle_new_user() returns trigger
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_name text := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  v_wanted text := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  v_base text;
  v_username text;
  v_try int := 0;
begin
  v_base := left(coalesce(nullif(v_wanted, ''), lower(regexp_replace(coalesce(v_name, split_part(coalesce(new.email, ''), '@', 1), 'racer'), '[^a-zA-Z0-9_]', '', 'g'))), 15);
  if char_length(v_base) < 3 then v_base := 'racer'; end if;
  v_username := case when char_length(v_wanted) between 3 and 20 then v_wanted else v_base end;
  while exists (select 1 from grandpix.profiles where username = v_username) loop
    v_try := v_try + 1;
    v_username := v_base || lpad(floor(random() * 10000)::int::text, 4, '0');
    if v_try > 20 then v_username := 'r' || left(replace(new.id::text, '-', ''), 19); exit; end if;
  end loop;
  insert into grandpix.profiles (id, display_name, username, name_set)
  values (new.id, left(coalesce(v_name, nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'New racer'), 30), v_username, v_name is not null)
  on conflict do nothing;
  return new;
end $$;

create trigger grandpix_on_auth_user_created after insert on auth.users
  for each row execute function grandpix.handle_new_user();

create function grandpix.is_admin() returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select coalesce((select is_admin from grandpix.profiles where id = auth.uid()), false)
$$;

-- live "is this username free?" for the sign-up form (no other information is revealed)
create function grandpix.username_available(p_username text) returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select p_username ~ '^[a-zA-Z0-9_]{3,20}$' and not exists (select 1 from grandpix.profiles where username = p_username::citext)
$$;

-- ── The grid ────────────────────────────────────────────────────────────────────────────────
create table grandpix.seasons (
  id uuid primary key default gen_random_uuid(),
  year int not null unique check (year between 2020 and 2100),
  name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);

-- ids are the results sources' own ids (e.g. "max_verstappen", "red_bull")
create table grandpix.teams (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  name text not null
);
create table grandpix.drivers (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  name text not null,
  -- other spellings for the type-a-name picker (lower case, no accents)
  aliases text[] not null default '{}',
  number int
);

-- ── Weekends and sessions ──────────────────────────────────────────────────────────────────
create type grandpix.weekend_status as enum ('draft', 'published', 'settled');
create type grandpix.session_kind as enum ('sprint_qualifying', 'sprint', 'qualifying', 'race');
create type grandpix.session_status as enum ('open', 'settled');

create table grandpix.weekends (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references grandpix.seasons (id) on delete cascade,
  round int not null check (round between 1 and 40),
  name text not null,                 -- "Bahrain Grand Prix"
  sprint boolean not null default false,
  status grandpix.weekend_status not null default 'draft',
  cancelled boolean not null default false,
  cancel_reason text,
  auto_key text unique,               -- "2027-1" (one per round, never recreated)
  created_at timestamptz not null default now(),
  unique (season_id, round)
);

-- the entry list: who drives for whom this weekend (reserve drivers appear here)
create table grandpix.weekend_entries (
  weekend_id uuid not null references grandpix.weekends (id) on delete cascade,
  driver_id text not null references grandpix.drivers (id),
  team_id text not null references grandpix.teams (id),
  primary key (weekend_id, driver_id)
);

create table grandpix.sessions (
  id uuid primary key default gen_random_uuid(),
  weekend_id uuid not null references grandpix.weekends (id) on delete cascade,
  kind grandpix.session_kind not null,
  scheduled_start timestamptz not null,
  -- set only if the session is brought forward (a delay never moves the lock)
  moved_start timestamptz,
  -- admin emergency lock
  locked_early_at timestamptz,
  -- Parc Fermé: the earliest of these (least() ignores nulls)
  locks_at timestamptz generated always as (least(scheduled_start, moved_start, locked_early_at)) stored,
  ends_at timestamptz not null,
  status grandpix.session_status not null default 'open',
  cancelled boolean not null default false,
  settled_at timestamptz,
  unique (weekend_id, kind),
  check (ends_at > scheduled_start)
);
create index sessions_locks_idx on grandpix.sessions (locks_at);

-- ── Questions and options ───────────────────────────────────────────────────────────────────
create type grandpix.question_status as enum ('open', 'settled', 'void');

create table grandpix.questions (
  id uuid primary key default gen_random_uuid(),
  weekend_id uuid not null references grandpix.weekends (id) on delete cascade,
  -- the section it belongs to and locks with
  session_id uuid not null references grandpix.sessions (id) on delete cascade,
  -- the section it's settled and scored with (weekend questions: the race)
  scored_session_id uuid not null references grandpix.sessions (id) on delete cascade,
  key text not null,
  kind text not null,
  prompt text not null,
  sort int not null default 0,
  pushable boolean not null default true,
  admin_confirm_only boolean not null default false,
  min_sources int not null default 2 check (min_sources between 1 and 3),
  multi_correct boolean not null default false,
  -- how many options each player picks (podium = 3), in slots 1..n
  picks_allowed int not null default 1 check (picks_allowed between 1 and 5),
  ordered boolean not null default false,
  order_bonus int not null default 0 check (order_bonus between 0 and 200),
  about text[] not null default '{}',
  is_weekend boolean not null default false,
  status grandpix.question_status not null default 'open',
  -- for ordered questions, in order (P1, P2, P3)
  correct_option_ids uuid[] not null default '{}',
  -- picks on these are void for the player who made them (driver not in the session)
  void_option_ids uuid[] not null default '{}',
  void_reason text,
  resolved_by text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (weekend_id, key),
  check (pushable = false or picks_allowed = 1)
);
create index questions_session_idx on grandpix.questions (session_id);
create index questions_scored_idx on grandpix.questions (scored_session_id);

create table grandpix.options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references grandpix.questions (id) on delete cascade,
  key text not null,
  label text not null,
  points int not null check (points between 0 and 200),
  push_penalty int not null default 5 check (push_penalty between 5 and 200),
  sort int not null default 0,
  unique (question_id, key)
);

-- ── Picks ───────────────────────────────────────────────────────────────────────────────────
create table grandpix.picks (
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  question_id uuid not null references grandpix.questions (id) on delete cascade,
  slot int not null default 1 check (slot between 1 and 5),
  option_id uuid not null references grandpix.options (id) on delete cascade,
  weekend_id uuid not null references grandpix.weekends (id) on delete cascade,
  session_id uuid not null references grandpix.sessions (id) on delete cascade,
  is_push boolean not null default false,
  picked_at timestamptz not null default now(),
  primary key (user_id, question_id, slot),
  -- the same driver can't fill two podium slots
  unique (user_id, question_id, option_id)
);
create index picks_question_idx on grandpix.picks (question_id);
create index picks_session_idx on grandpix.picks (session_id);
-- one Push Lap per person per section
create unique index picks_one_push_per_section on grandpix.picks (user_id, session_id) where is_push;

create table grandpix.pick_confirmations (
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  session_id uuid not null references grandpix.sessions (id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

-- ── Groups ──────────────────────────────────────────────────────────────────────────────────
create table grandpix.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique,
  created_by uuid not null references grandpix.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table grandpix.memberships (
  group_id uuid not null references grandpix.groups (id) on delete cascade,
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (group_id, user_id)
);
create index memberships_user_idx on grandpix.memberships (user_id);

create function grandpix.is_member(g uuid) returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select exists (select 1 from grandpix.memberships where group_id = g and user_id = auth.uid() and left_at is null)
$$;

create function grandpix.is_host(g uuid) returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select exists (select 1 from grandpix.memberships where group_id = g and user_id = auth.uid() and role = 'owner' and left_at is null)
$$;

-- ── Results, scores, reveals, logs ──────────────────────────────────────────────────────────
create table grandpix.result_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references grandpix.questions (id) on delete cascade,
  source text not null,                       -- "openf1", "jolpica", "admin"
  -- ["option-uuid", ...] | "void" | null (source can't tell)
  answer jsonb,
  evidence text,
  is_admin boolean not null default false,
  created_by uuid references grandpix.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index result_reports_question_idx on grandpix.result_reports (question_id);

-- one row per scored section per league (group_id null = the global league)
create table grandpix.scores (
  session_id uuid not null references grandpix.sessions (id) on delete cascade,
  weekend_id uuid not null references grandpix.weekends (id) on delete cascade,
  group_id uuid references grandpix.groups (id) on delete cascade,
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  points int not null,
  correct int not null,
  bold_correct int not null,
  exact_podiums int not null default 0,
  first_pick_at timestamptz not null,
  breakdown jsonb not null default '[]'
);
create unique index scores_unique on grandpix.scores (session_id, group_id, user_id) nulls not distinct;
create index scores_group_idx on grandpix.scores (group_id);
create index scores_weekend_idx on grandpix.scores (weekend_id);

-- Spoiler Shield: you've tapped to see this session's results
create table grandpix.reveals (
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  session_id uuid not null references grandpix.sessions (id) on delete cascade,
  revealed_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create table grandpix.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  weekend_id uuid references grandpix.weekends (id) on delete set null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- "send once" log for notifications (new card, Parc Fermé reminder, grid's set, admin alerts)
create table grandpix.notification_log (
  key text primary key,
  sent_at timestamptz not null default now()
);

create table grandpix.autopilot_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  ok boolean not null,
  log jsonb not null default '[]'
);
create index autopilot_runs_ran_at on grandpix.autopilot_runs (ran_at desc);

-- ── Row level security ──────────────────────────────────────────────────────────────────────
alter table grandpix.profiles enable row level security;
alter table grandpix.seasons enable row level security;
alter table grandpix.teams enable row level security;
alter table grandpix.drivers enable row level security;
alter table grandpix.weekends enable row level security;
alter table grandpix.weekend_entries enable row level security;
alter table grandpix.sessions enable row level security;
alter table grandpix.questions enable row level security;
alter table grandpix.options enable row level security;
alter table grandpix.picks enable row level security;
alter table grandpix.pick_confirmations enable row level security;
alter table grandpix.groups enable row level security;
alter table grandpix.memberships enable row level security;
alter table grandpix.result_reports enable row level security;
alter table grandpix.scores enable row level security;
alter table grandpix.reveals enable row level security;
alter table grandpix.audit_log enable row level security;
alter table grandpix.notification_log enable row level security; -- service role only
alter table grandpix.autopilot_runs enable row level security;

create function grandpix.weekend_visible(w uuid) returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select exists (select 1 from grandpix.weekends where id = w and ((status <> 'draft' and not cancelled) or grandpix.is_admin()))
$$;

create policy profiles_read on grandpix.profiles for select to authenticated using (true);
create policy profiles_update_own on grandpix.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy seasons_read on grandpix.seasons for select to authenticated using (true);
create policy seasons_admin on grandpix.seasons for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy teams_read on grandpix.teams for select to authenticated using (true);
create policy teams_admin on grandpix.teams for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy drivers_read on grandpix.drivers for select to authenticated using (true);
create policy drivers_admin on grandpix.drivers for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());

create policy weekends_read on grandpix.weekends for select to authenticated using ((status <> 'draft' and not cancelled) or grandpix.is_admin());
create policy weekends_admin on grandpix.weekends for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy entries_read on grandpix.weekend_entries for select to authenticated using (grandpix.weekend_visible(weekend_id));
create policy entries_admin on grandpix.weekend_entries for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy sessions_read on grandpix.sessions for select to authenticated using (grandpix.weekend_visible(weekend_id));
create policy sessions_admin on grandpix.sessions for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy questions_read on grandpix.questions for select to authenticated using (grandpix.weekend_visible(weekend_id));
create policy questions_admin on grandpix.questions for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy options_read on grandpix.options for select to authenticated
  using (exists (select 1 from grandpix.questions q where q.id = question_id and grandpix.weekend_visible(q.weekend_id)));
create policy options_admin on grandpix.options for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());

-- your own picks always; anyone's once that section is in Parc Fermé (that's the reveal)
create policy picks_read on grandpix.picks for select to authenticated
  using (user_id = auth.uid() or grandpix.is_admin() or exists (select 1 from grandpix.sessions s where s.id = session_id and s.locks_at <= now()));
create policy confirmations_own on grandpix.pick_confirmations for select to authenticated using (user_id = auth.uid());

create policy groups_read on grandpix.groups for select to authenticated using (grandpix.is_member(id) or grandpix.is_admin());
create policy memberships_read on grandpix.memberships for select to authenticated using (grandpix.is_member(group_id) or user_id = auth.uid());

create policy reports_admin on grandpix.result_reports for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy scores_read on grandpix.scores for select to authenticated using (group_id is null or grandpix.is_member(group_id));
create policy reveals_own on grandpix.reveals for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy audit_admin on grandpix.audit_log for select to authenticated using (grandpix.is_admin());
create policy runs_admin_read on grandpix.autopilot_runs for select to authenticated using (grandpix.is_admin());

-- ── RPCs: picks ─────────────────────────────────────────────────────────────────────────────

-- Make or change a pick (and optionally put the section's Push Lap on it). Parc Fermé is enforced
-- here on the server clock. Podium-style questions take a slot (1..picks_allowed); picking a
-- driver who is already in another slot moves them.
create function grandpix.submit_pick(p_question uuid, p_option uuid, p_push boolean default false, p_slot int default 1)
returns void language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_uid uuid := auth.uid();
  q record;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select qu.id, qu.weekend_id, qu.session_id, qu.pushable, qu.picks_allowed, qu.status, s.locks_at, s.cancelled, w.status as weekend_status, w.cancelled as weekend_cancelled
    into q from grandpix.questions qu join grandpix.sessions s on s.id = qu.session_id join grandpix.weekends w on w.id = qu.weekend_id
    where qu.id = p_question;
  if q.id is null or q.weekend_status = 'draft' then raise exception 'question_not_found' using errcode = 'P0002'; end if;
  if now() >= q.locks_at or q.status <> 'open' or q.weekend_status <> 'published' or q.cancelled or q.weekend_cancelled then
    raise exception 'parc_ferme' using errcode = 'P0001', hint = 'This section is in Parc Fermé: picks are closed.';
  end if;
  if not exists (select 1 from grandpix.options where id = p_option and question_id = p_question) then
    raise exception 'invalid_option' using errcode = '22023';
  end if;
  if p_slot < 1 or p_slot > q.picks_allowed then raise exception 'invalid_slot' using errcode = '22023'; end if;
  if p_push and not q.pushable then raise exception 'not_pushable' using errcode = '22023'; end if;

  -- the Push Lap moves here from anywhere else in this section
  if p_push then
    update grandpix.picks set is_push = false where user_id = v_uid and session_id = q.session_id and is_push and question_id <> p_question;
  end if;
  -- the same driver in another slot moves to this one
  delete from grandpix.picks where user_id = v_uid and question_id = p_question and option_id = p_option and slot <> p_slot;

  insert into grandpix.picks as pk (user_id, question_id, slot, option_id, weekend_id, session_id, is_push, picked_at)
  values (v_uid, p_question, p_slot, p_option, q.weekend_id, q.session_id, p_push, now())
  on conflict (user_id, question_id, slot) do update
    set option_id = excluded.option_id,
        is_push = excluded.is_push,
        -- changing your answer resets the clock (tie-breaks, futures bonus); moving the Push doesn't
        picked_at = case when pk.option_id <> excluded.option_id then now() else pk.picked_at end;
end $$;

-- Take a pick back (one slot, or the whole question when p_slot is null).
create function grandpix.clear_pick(p_question uuid, p_slot int default null) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if exists (select 1 from grandpix.questions qu join grandpix.sessions s on s.id = qu.session_id where qu.id = p_question and now() >= s.locks_at) then
    raise exception 'parc_ferme' using errcode = 'P0001';
  end if;
  delete from grandpix.picks where user_id = auth.uid() and question_id = p_question and (p_slot is null or slot = p_slot);
  -- an incomplete section is no longer confirmed
  delete from grandpix.pick_confirmations c using grandpix.questions qu
    where qu.id = p_question and c.session_id = qu.session_id and c.user_id = auth.uid();
end $$;

-- "Confirm picks" for a section: every open question fully answered.
create function grandpix.confirm_picks(p_session uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_uid uuid := auth.uid(); v_needed int; v_mine int;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if exists (select 1 from grandpix.sessions where id = p_session and now() >= locks_at) then raise exception 'parc_ferme' using errcode = 'P0001'; end if;
  select coalesce(sum(picks_allowed), 0) into v_needed from grandpix.questions where session_id = p_session and status = 'open';
  select count(*) into v_mine from grandpix.picks p join grandpix.questions q on q.id = p.question_id
    where p.user_id = v_uid and p.session_id = p_session and q.status = 'open';
  if v_needed = 0 or v_mine < v_needed then raise exception 'picks_incomplete' using errcode = '22023'; end if;
  insert into grandpix.pick_confirmations (user_id, session_id) values (v_uid, p_session)
  on conflict (user_id, session_id) do update set confirmed_at = now();
end $$;

-- The reveal: how a group (or everyone, when p_group is null) split on each question of a section.
-- Only once the section is in Parc Fermé.
create function grandpix.pick_split(p_session uuid, p_group uuid default null)
returns table (question_id uuid, option_id uuid, picks bigint)
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
begin
  if not exists (select 1 from grandpix.sessions where id = p_session and locks_at <= now()) then
    raise exception 'not_locked_yet' using errcode = 'P0001';
  end if;
  if p_group is not null and not grandpix.is_member(p_group) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
    select pk.question_id, pk.option_id, count(*)
    from grandpix.picks pk
    where pk.session_id = p_session
      and (p_group is null or pk.user_id in (select m.user_id from grandpix.memberships m where m.group_id = p_group and m.left_at is null))
    group by pk.question_id, pk.option_id;
end $$;

-- Who in the group has picked for a section and who has confirmed. What they picked stays hidden.
create function grandpix.group_pick_progress(p_group uuid, p_session uuid)
returns table (user_id uuid, picks int, has_push boolean, confirmed boolean)
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    select m.user_id,
           (select count(*)::int from grandpix.picks p where p.user_id = m.user_id and p.session_id = p_session),
           exists (select 1 from grandpix.picks p where p.user_id = m.user_id and p.session_id = p_session and p.is_push),
           exists (select 1 from grandpix.pick_confirmations c where c.user_id = m.user_id and c.session_id = p_session)
    from grandpix.memberships m
    where m.group_id = p_group and m.left_at is null;
end $$;

-- ── RPCs: groups ────────────────────────────────────────────────────────────────────────────
create function grandpix.gen_invite_code() returns text language sql volatile as $$
  -- no 0/O/1/I so codes are easy to read out
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6)
$$;

create function grandpix.create_group(p_name text) returns grandpix.groups
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare g grandpix.groups; v_code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'invalid_name' using errcode = '22023'; end if;
  if (select count(*) from grandpix.memberships where user_id = auth.uid() and left_at is null) >= 20 then
    raise exception 'too_many_groups' using errcode = 'P0001';
  end if;
  loop
    v_code := grandpix.gen_invite_code();
    exit when not exists (select 1 from grandpix.groups where invite_code = v_code);
  end loop;
  insert into grandpix.groups (name, invite_code, created_by) values (trim(p_name), v_code, auth.uid()) returning * into g;
  insert into grandpix.memberships (group_id, user_id, role) values (g.id, auth.uid(), 'owner');
  return g;
end $$;

create function grandpix.join_group(p_code text) returns grandpix.groups
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare g grandpix.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into g from grandpix.groups where invite_code = upper(trim(p_code));
  if g.id is null then raise exception 'invalid_code' using errcode = 'P0002', hint = 'That invite code does not exist.'; end if;
  if (select count(*) from grandpix.memberships where group_id = g.id and left_at is null) >= 100 then
    raise exception 'group_full' using errcode = 'P0001';
  end if;
  insert into grandpix.memberships (group_id, user_id) values (g.id, auth.uid())
  on conflict (group_id, user_id) do update
    set joined_at = case when grandpix.memberships.left_at is null then grandpix.memberships.joined_at else now() end,
        left_at = null;
  return g;
end $$;

-- name preview for an invite link, without joining
create function grandpix.group_preview(p_code text) returns table (name text, members bigint)
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select g.name, (select count(*) from grandpix.memberships m where m.group_id = g.id and m.left_at is null)
  from grandpix.groups g where g.invite_code = upper(trim(p_code))
$$;

-- A host who leaves hands the group to the longest-standing member (a group is never host-less).
create function grandpix.leave_group(p_group uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_next uuid;
begin
  if grandpix.is_host(p_group) then
    select user_id into v_next from grandpix.memberships
      where group_id = p_group and user_id <> auth.uid() and left_at is null order by joined_at limit 1;
    if v_next is not null then
      update grandpix.memberships set role = 'owner' where group_id = p_group and user_id = v_next;
    end if;
    update grandpix.memberships set role = 'member' where group_id = p_group and user_id = auth.uid();
  end if;
  update grandpix.memberships set left_at = now() where group_id = p_group and user_id = auth.uid() and left_at is null;
end $$;

create function grandpix.rename_group(p_group uuid, p_name text) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'invalid_name' using errcode = '22023'; end if;
  update grandpix.groups set name = trim(p_name) where id = p_group;
end $$;

create function grandpix.remove_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot_remove_self' using errcode = '22023'; end if;
  update grandpix.memberships set left_at = now() where group_id = p_group and user_id = p_user and left_at is null;
end $$;

create function grandpix.reset_invite_code(p_group uuid) returns text
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_code text;
begin
  if not grandpix.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  loop
    v_code := grandpix.gen_invite_code();
    exit when not exists (select 1 from grandpix.groups where invite_code = v_code);
  end loop;
  update grandpix.groups set invite_code = v_code where id = p_group;
  return v_code;
end $$;

create function grandpix.make_host(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  if not exists (select 1 from grandpix.memberships where group_id = p_group and user_id = p_user and left_at is null) then
    raise exception 'not_a_member' using errcode = 'P0002';
  end if;
  update grandpix.memberships set role = 'member' where group_id = p_group and user_id = auth.uid();
  update grandpix.memberships set role = 'owner' where group_id = p_group and user_id = p_user;
end $$;

create function grandpix.delete_group(p_group uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  delete from grandpix.groups where id = p_group; -- memberships and group scores go with it; picks are personal and stay
end $$;

-- ── Leaderboards ────────────────────────────────────────────────────────────────────────────
-- Weekend or season table for the global league (p_group null) or a group. Results of sessions
-- are only in `scores` once settled, so Spoiler Shield is a display choice in the app.
create function grandpix.leaderboard(p_season uuid, p_weekend uuid default null, p_group uuid default null)
returns table (user_id uuid, display_name text, username citext, points bigint, correct bigint, bold_correct bigint, exact_podiums bigint, weekends bigint, first_pick_at timestamptz)
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
begin
  if p_group is not null and not grandpix.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    select s.user_id, p.display_name, p.username, sum(s.points), sum(s.correct), sum(s.bold_correct), sum(s.exact_podiums),
           count(distinct s.weekend_id), min(s.first_pick_at)
    from grandpix.scores s
    join grandpix.weekends w on w.id = s.weekend_id
    join grandpix.profiles p on p.id = s.user_id
    where w.season_id = p_season
      and (p_weekend is null or s.weekend_id = p_weekend)
      and s.group_id is not distinct from p_group
    group by s.user_id, p.display_name, p.username
    order by sum(s.points) desc, sum(s.correct) desc, sum(s.bold_correct) desc, min(s.first_pick_at);
end $$;

-- ── Settling (service role only) ────────────────────────────────────────────────────────────
-- Written by the settle Edge Function in one transaction: answers for the questions scored with
-- this section, and every league's scores for it. Recomputed from scratch every time.
create function grandpix.apply_settlement(p_session uuid, p_questions jsonb, p_scores jsonb, p_actor uuid)
returns void language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare item jsonb; v_weekend uuid;
begin
  select weekend_id into v_weekend from grandpix.sessions where id = p_session;
  if v_weekend is null then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  for item in select * from jsonb_array_elements(p_questions) loop
    update grandpix.questions set
      status = (item->>'status')::grandpix.question_status,
      correct_option_ids = coalesce((select array_agg(x::uuid order by ord) from jsonb_array_elements_text(item->'correct_option_ids') with ordinality as t(x, ord)), '{}'),
      void_option_ids = coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(item->'void_option_ids') x), '{}'),
      void_reason = item->>'void_reason',
      resolved_by = item->>'resolved_by',
      resolved_at = now()
    where id = (item->>'id')::uuid and scored_session_id = p_session;
  end loop;
  delete from grandpix.scores where session_id = p_session;
  insert into grandpix.scores (session_id, weekend_id, group_id, user_id, points, correct, bold_correct, exact_podiums, first_pick_at, breakdown)
  select p_session, v_weekend, nullif(s->>'group_id', '')::uuid, (s->>'user_id')::uuid, (s->>'points')::int, (s->>'correct')::int,
         (s->>'bold_correct')::int, coalesce((s->>'exact_podiums')::int, 0), (s->>'first_pick_at')::timestamptz, coalesce(s->'breakdown', '[]')
  from jsonb_array_elements(p_scores) s;
  update grandpix.sessions set status = 'settled', settled_at = now() where id = p_session;
  -- the weekend is settled once every session is
  update grandpix.weekends set status = 'settled'
    where id = v_weekend and not exists (select 1 from grandpix.sessions where weekend_id = v_weekend and status <> 'settled' and not cancelled);
  insert into grandpix.audit_log (actor, action, weekend_id, details)
  values (p_actor, 'settle', v_weekend, jsonb_build_object('session', p_session, 'questions', jsonb_array_length(p_questions), 'scores', jsonb_array_length(p_scores)));
end $$;

-- ── Grants ──────────────────────────────────────────────────────────────────────────────────
-- Newer Supabase projects don't give the API roles access to new tables automatically.
-- Row Level Security still decides which rows anyone can see or change.
grant usage on schema grandpix to anon, authenticated, service_role;
grant all on all tables in schema grandpix to service_role;
grant all on all sequences in schema grandpix to service_role;
grant execute on all functions in schema grandpix to service_role;

grant select, insert, update, delete on all tables in schema grandpix to authenticated;
grant usage, select on all sequences in schema grandpix to authenticated;

-- what must only change through checked functions or the server
revoke insert, update, delete on grandpix.picks, grandpix.pick_confirmations, grandpix.scores, grandpix.groups, grandpix.memberships from authenticated;
revoke all on grandpix.notification_log from authenticated;
revoke update on grandpix.profiles from authenticated;
grant update (display_name, username, name_set, spoiler_free, push_token) on grandpix.profiles to authenticated;

-- signed-out visitors get nothing from the tables (sign-in itself goes through Supabase Auth)
revoke all on all tables in schema grandpix from anon;

revoke execute on all functions in schema grandpix from public, anon, authenticated;
grant execute on function
  grandpix.is_admin(), grandpix.is_member(uuid), grandpix.is_host(uuid), grandpix.weekend_visible(uuid),
  grandpix.submit_pick(uuid, uuid, boolean, int), grandpix.clear_pick(uuid, int), grandpix.confirm_picks(uuid),
  grandpix.pick_split(uuid, uuid), grandpix.group_pick_progress(uuid, uuid),
  grandpix.create_group(text), grandpix.join_group(text), grandpix.group_preview(text), grandpix.leave_group(uuid),
  grandpix.rename_group(uuid, text), grandpix.remove_member(uuid, uuid), grandpix.reset_invite_code(uuid),
  grandpix.make_host(uuid, uuid), grandpix.delete_group(uuid), grandpix.leaderboard(uuid, uuid, uuid)
  to authenticated;
grant execute on function grandpix.username_available(text) to anon, authenticated;
-- apply_settlement, gen_invite_code, handle_new_user: server only

alter default privileges in schema grandpix grant all on tables to service_role;
alter default privileges in schema grandpix grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema grandpix grant execute on functions to service_role;
