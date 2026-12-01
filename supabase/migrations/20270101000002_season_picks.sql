-- GRAND PIX lives in its own schema, `grandpix`, so it can share a Supabase project with another
-- app (it never touches the `public` schema). Moving it to its own project later = copy this schema.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

-- Pre-season picks: Drivers' Champion, Constructors' Champion and a couple more.
-- Each is made ONCE and can't be changed (so an early call is a real commitment, and pays up to
-- ×1.5). They open before the season and lock when the first race starts. Hidden from everyone
-- else until then, like every other pick.

create table grandpix.season_questions (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references grandpix.seasons (id) on delete cascade,
  key text not null,
  kind text not null,
  prompt text not null,
  sort int not null default 0,
  opens_at timestamptz not null,
  locks_at timestamptz not null,
  status grandpix.question_status not null default 'open',
  correct_option_ids uuid[] not null default '{}',
  void_reason text,
  resolved_by text,
  resolved_at timestamptz,
  unique (season_id, key),
  check (locks_at > opens_at)
);

create table grandpix.season_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references grandpix.season_questions (id) on delete cascade,
  key text not null,
  label text not null,
  points int not null check (points between 0 and 200),
  sort int not null default 0,
  unique (question_id, key)
);

create table grandpix.season_picks (
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  question_id uuid not null references grandpix.season_questions (id) on delete cascade,
  option_id uuid not null references grandpix.season_options (id) on delete cascade,
  season_id uuid not null references grandpix.seasons (id) on delete cascade,
  picked_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create index season_picks_question_idx on grandpix.season_picks (question_id);

-- written by the server when the season is settled (group_id null = the global league)
create table grandpix.season_scores (
  season_id uuid not null references grandpix.seasons (id) on delete cascade,
  group_id uuid references grandpix.groups (id) on delete cascade,
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  points int not null,
  correct int not null,
  bold_correct int not null default 0,
  first_pick_at timestamptz not null,
  breakdown jsonb not null default '[]'
);
create unique index season_scores_unique on grandpix.season_scores (season_id, group_id, user_id) nulls not distinct;

alter table grandpix.season_questions enable row level security;
alter table grandpix.season_options enable row level security;
alter table grandpix.season_picks enable row level security;
alter table grandpix.season_scores enable row level security;

create policy season_questions_read on grandpix.season_questions for select to authenticated using (true);
create policy season_questions_admin on grandpix.season_questions for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
create policy season_options_read on grandpix.season_options for select to authenticated using (true);
create policy season_options_admin on grandpix.season_options for all to authenticated using (grandpix.is_admin()) with check (grandpix.is_admin());
-- your own always; everyone's once the question has locked
create policy season_picks_read on grandpix.season_picks for select to authenticated
  using (user_id = auth.uid() or grandpix.is_admin() or exists (select 1 from grandpix.season_questions q where q.id = question_id and q.locks_at <= now()));
create policy season_scores_read on grandpix.season_scores for select to authenticated using (group_id is null or grandpix.is_member(group_id));

grant select on grandpix.season_questions, grandpix.season_options, grandpix.season_picks, grandpix.season_scores to authenticated;
grant insert, update, delete on grandpix.season_questions, grandpix.season_options to authenticated; -- admins only, by RLS
grant all on grandpix.season_questions, grandpix.season_options, grandpix.season_picks, grandpix.season_scores to service_role;

-- Make a season pick. Once made it's final: there is no way to change or remove it.
create function grandpix.submit_season_pick(p_question uuid, p_option uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_uid uuid := auth.uid(); q record;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into q from grandpix.season_questions where id = p_question;
  if q.id is null then raise exception 'question_not_found' using errcode = 'P0002'; end if;
  if now() < q.opens_at then raise exception 'picks_not_open' using errcode = 'P0001'; end if;
  if now() >= q.locks_at or q.status <> 'open' then raise exception 'parc_ferme' using errcode = 'P0001'; end if;
  if not exists (select 1 from grandpix.season_options where id = p_option and question_id = p_question) then
    raise exception 'invalid_option' using errcode = '22023';
  end if;
  insert into grandpix.season_picks (user_id, question_id, option_id, season_id) values (v_uid, p_question, p_option, q.season_id)
  on conflict (user_id, question_id) do nothing;
  if not found then raise exception 'season_pick_final' using errcode = 'P0001', hint = 'Season picks can''t be changed.'; end if;
end $$;

-- How a group (or everyone) split on a season question, once it has locked.
create function grandpix.season_pick_split(p_question uuid, p_group uuid default null)
returns table (option_id uuid, picks bigint)
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
begin
  if not exists (select 1 from grandpix.season_questions where id = p_question and locks_at <= now()) then
    raise exception 'not_locked_yet' using errcode = 'P0001';
  end if;
  if p_group is not null and not grandpix.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    select sp.option_id, count(*) from grandpix.season_picks sp
    where sp.question_id = p_question
      and (p_group is null or sp.user_id in (select m.user_id from grandpix.memberships m where m.group_id = p_group and m.left_at is null))
    group by sp.option_id;
end $$;

-- Written by the server at the end of the season.
create function grandpix.apply_season_settlement(p_season uuid, p_questions jsonb, p_scores jsonb, p_actor uuid)
returns void language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare item jsonb;
begin
  for item in select * from jsonb_array_elements(p_questions) loop
    update grandpix.season_questions set
      status = (item->>'status')::grandpix.question_status,
      correct_option_ids = coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(item->'correct_option_ids') x), '{}'),
      void_reason = item->>'void_reason', resolved_by = item->>'resolved_by', resolved_at = now()
    where id = (item->>'id')::uuid and season_id = p_season;
  end loop;
  delete from grandpix.season_scores where season_id = p_season;
  insert into grandpix.season_scores (season_id, group_id, user_id, points, correct, bold_correct, first_pick_at, breakdown)
  select p_season, nullif(s->>'group_id', '')::uuid, (s->>'user_id')::uuid, (s->>'points')::int, (s->>'correct')::int,
         coalesce((s->>'bold_correct')::int, 0), (s->>'first_pick_at')::timestamptz, coalesce(s->'breakdown', '[]')
  from jsonb_array_elements(p_scores) s;
  insert into grandpix.audit_log (actor, action, details) values (p_actor, 'settle_season', jsonb_build_object('season', p_season));
end $$;

-- The season table now includes season picks (weekend tables don't).
drop function grandpix.leaderboard(uuid, uuid, uuid);
create function grandpix.leaderboard(p_season uuid, p_weekend uuid default null, p_group uuid default null)
returns table (user_id uuid, display_name text, username citext, points bigint, correct bigint, bold_correct bigint, exact_podiums bigint, weekends bigint, first_pick_at timestamptz)
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
begin
  if p_group is not null and not grandpix.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    with rows as (
      select s.user_id, s.points, s.correct, s.bold_correct, s.exact_podiums, s.weekend_id, s.first_pick_at
      from grandpix.scores s join grandpix.weekends w on w.id = s.weekend_id
      where w.season_id = p_season and (p_weekend is null or s.weekend_id = p_weekend) and s.group_id is not distinct from p_group
      union all
      select ss.user_id, ss.points, ss.correct, ss.bold_correct, 0, null::uuid, ss.first_pick_at
      from grandpix.season_scores ss
      where p_weekend is null and ss.season_id = p_season and ss.group_id is not distinct from p_group
    )
    select r.user_id, p.display_name, p.username, sum(r.points), sum(r.correct), sum(r.bold_correct), sum(r.exact_podiums),
           count(distinct r.weekend_id), min(r.first_pick_at)
    from rows r join grandpix.profiles p on p.id = r.user_id
    group by r.user_id, p.display_name, p.username
    order by sum(r.points) desc, sum(r.correct) desc, sum(r.bold_correct) desc, min(r.first_pick_at);
end $$;

revoke execute on function grandpix.submit_season_pick(uuid, uuid), grandpix.season_pick_split(uuid, uuid),
  grandpix.apply_season_settlement(uuid, jsonb, jsonb, uuid), grandpix.leaderboard(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function grandpix.submit_season_pick(uuid, uuid), grandpix.season_pick_split(uuid, uuid), grandpix.leaderboard(uuid, uuid, uuid) to authenticated;
grant execute on function grandpix.apply_season_settlement(uuid, jsonb, jsonb, uuid) to service_role;
