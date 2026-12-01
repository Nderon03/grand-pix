-- GRAND PIX lives in its own schema, `grandpix`, so it can share a Supabase project with another
-- app (it never touches the `public` schema). Moving it to its own project later = copy this schema.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

-- OUTSIDE LINE: the daily F1 trivia lap. Five corners a day (T1–T5); the fifth, the Final Corner,
-- is worth double. Any correct answer scores; the fewer players gave the same answer, the more it's
-- worth. Answers can be drivers, teams or circuits. Correct answers never leave the server until
-- you've answered. The bank is in supabase/outside_line_bank.sql (generated from src/outsideline/bank.ts).
-- The game day is midnight to midnight UTC (F1 is watched everywhere).

create table grandpix.ol_entities (
  id text primary key,
  kind text not null check (kind in ('driver', 'team', 'circuit')),
  name text not null,
  aliases text[] not null default '{}',   -- normalised ways it can be typed
  fame int not null default 3             -- how obvious an answer it is (until players have answered)
);
create index ol_entities_aliases on grandpix.ol_entities using gin (aliases);

create table grandpix.ol_questions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  category text not null,
  kind text not null check (kind in ('driver', 'team', 'circuit')),
  prompt text not null,
  answers text[] not null,
  active boolean not null default true,
  last_used date
);

create table grandpix.ol_days (
  day date not null,
  corner int not null check (corner between 1 and 5),
  question_id uuid not null references grandpix.ol_questions (id),
  primary key (day, corner)
);

create table grandpix.ol_answers (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  corner int not null,
  question_id uuid not null references grandpix.ol_questions (id),
  entity_id text references grandpix.ol_entities (id),
  raw text,
  correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, corner),
  foreign key (day, corner) references grandpix.ol_days (day, corner)
);
create index ol_answers_day on grandpix.ol_answers (day, corner);

alter table grandpix.ol_entities enable row level security;
alter table grandpix.ol_questions enable row level security;
alter table grandpix.ol_days enable row level security;
alter table grandpix.ol_answers enable row level security;
create policy ol_entities_read on grandpix.ol_entities for select to authenticated using (true);
create policy ol_answers_own on grandpix.ol_answers for select to authenticated using (user_id = auth.uid());
revoke all on grandpix.ol_entities, grandpix.ol_questions, grandpix.ol_days, grandpix.ol_answers from anon, authenticated;
grant select on grandpix.ol_entities, grandpix.ol_answers to authenticated;
grant all on grandpix.ol_entities, grandpix.ol_questions, grandpix.ol_days, grandpix.ol_answers to service_role;

create function grandpix.ol_today_date() returns date language sql stable as $$ select (now() at time zone 'UTC')::date $$;

-- Same rules as norm() in src/outsideline/logic.ts.
create function grandpix.ol_norm(t text) returns text
language sql immutable as $$
  select trim(regexp_replace(regexp_replace(regexp_replace(
    translate(lower(coalesce(t, '')), 'áàâäãåéèêëíìîïóòôöõúùûüñçýÿ', 'aaaaaaeeeeiiiiooooouuuuncyy'),
    '&', ' and ', 'g'), '[^a-z0-9]+', ' ', 'g'), '^ ?the ', ''))
$$;

-- The day's lap: easy, easy, medium, medium, hard (the Final Corner). Least recently used first,
-- one category per corner where possible.
create function grandpix.ol_ensure_day(p_day date) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_plan text[] := array['easy', 'easy', 'medium', 'medium', 'hard'];
  v_used_cats text[] := '{}';
  v_used_q uuid[] := '{}';
  v_q record;
  i int;
begin
  if exists (select 1 from ol_days where day = p_day) then return; end if;
  perform pg_advisory_xact_lock(hashtext('ol:' || p_day));
  if exists (select 1 from ol_days where day = p_day) then return; end if;
  for i in 1 .. 5 loop
    select q.id, q.category into v_q
    from ol_questions q
    where q.active and q.difficulty = v_plan[i] and not (q.id = any (v_used_q))
    order by (q.category = any (v_used_cats)), q.last_used nulls first, random()
    limit 1;
    if v_q.id is null then continue; end if;
    insert into ol_days (day, corner, question_id) values (p_day, i, v_q.id);
    update ol_questions set last_used = p_day where id = v_q.id;
    v_used_q := v_used_q || v_q.id;
    v_used_cats := v_used_cats || v_q.category;
  end loop;
end $$;

-- Everyone's points for a day, recalculated from the whole day (so playing early or late makes no
-- difference; final at midnight). Same formula as points() in src/outsideline/logic.ts. While few
-- have answered, how obvious each answer is comes from fame plus what players said on past days.
create function grandpix.ol_scored(p_day date)
returns table (user_id uuid, corner int, entity_id text, correct boolean, share numeric, points int)
language sql stable security definer set search_path = grandpix, extensions, public as $$
  with a as (
    select a.user_id, a.corner, a.entity_id, a.correct from ol_answers a where a.day = p_day
  ), n as (
    select corner, count(*)::numeric as n from a group by corner
  ), same as (
    select corner, entity_id, count(*)::numeric as c from a where correct group by corner, entity_id
  ), said as (
    select x.entity_id, count(*)::numeric as c from ol_answers x
    where x.correct and x.day between p_day - 90 and p_day - 1 group by x.entity_id
  ), w as (
    select d.corner, e.id as entity_id,
      power(e.fame + 2 * coalesce(s.c, 0), 1.5) / sum(power(e.fame + 2 * coalesce(s.c, 0), 1.5)) over (partition by d.corner) as w
    from ol_days d join ol_questions q on q.id = d.question_id
    join ol_entities e on e.id = any (q.answers)
    left join said s on s.entity_id = e.id
    where d.day = p_day
  )
  select a.user_id, a.corner, a.entity_id, a.correct,
    case when a.correct then round((s.c + 10 * coalesce(w.w, 0)) / (n.n + 10), 4) end,
    case when a.correct then (greatest(10, round(100 * power(1 - (s.c + 10 * coalesce(w.w, 0)) / (n.n + 10), 2))) * case when a.corner = 5 then 2 else 1 end)::int else 0 end
  from a join n on n.corner = a.corner
  left join same s on s.corner = a.corner and s.entity_id = a.entity_id
  left join w on w.corner = a.corner and w.entity_id = a.entity_id
$$;

create function grandpix.ol_top(p_day date, p_corner int, p_limit int default 5)
returns jsonb language sql stable security definer set search_path = grandpix, extensions, public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'share', t.share, 'count', t.c) order by t.c desc, t.name), '[]')
  from (
    select e.name, count(*) as c, round(count(*)::numeric / nullif((select count(*) from ol_answers x where x.day = p_day and x.corner = p_corner), 0), 4) as share
    from ol_answers a join ol_entities e on e.id = a.entity_id
    where a.day = p_day and a.corner = p_corner and a.correct
    group by e.name order by count(*) desc, e.name limit p_limit
  ) t
$$;

-- Today's lap (no answers), with yours so far.
create function grandpix.ol_today() returns jsonb
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_day date := ol_today_date(); v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  perform ol_ensure_day(v_day);
  return jsonb_build_object(
    'day', v_day,
    'players', (select count(distinct user_id) from ol_answers where day = v_day),
    'corners', coalesce((
      select jsonb_agg(jsonb_build_object(
        'corner', d.corner, 'difficulty', q.difficulty, 'category', q.category, 'kind', q.kind, 'prompt', q.prompt,
        'pool', cardinality(q.answers), 'final', d.corner = 5,
        'mine', case when a.corner is null then null else jsonb_build_object(
          'name', coalesce(e.name, a.raw), 'correct', a.correct, 'points', s.points, 'share', s.share,
          'provisional', (select count(*) from ol_answers x where x.day = v_day and x.corner = d.corner) < 20) end
      ) order by d.corner)
      from ol_days d join ol_questions q on q.id = d.question_id
      left join ol_answers a on a.day = d.day and a.corner = d.corner and a.user_id = v_uid
      left join ol_entities e on e.id = a.entity_id
      left join ol_scored(v_day) s on s.user_id = v_uid and s.corner = d.corner
      where d.day = v_day), '[]')
  );
end $$;

-- Answer one corner (once). p_answer: a typed name or an entity id; null = pass.
create function grandpix.ol_submit(p_corner int, p_answer text) returns jsonb
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_day date := ol_today_date();
  v_uid uuid := auth.uid();
  v_q ol_questions;
  v_e ol_entities;
  v_norm text := ol_norm(p_answer);
  v_correct boolean;
  v_s record;
  v_answered int;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  perform ol_ensure_day(v_day);
  select q.* into v_q from ol_days d join ol_questions q on q.id = d.question_id where d.day = v_day and d.corner = p_corner;
  if v_q.id is null then raise exception 'question_not_found'; end if;
  if exists (select 1 from ol_answers where user_id = v_uid and day = v_day and corner = p_corner) then raise exception 'already_answered'; end if;
  if v_norm <> '' then
    select * into v_e from ol_entities
    where kind = v_q.kind and (id = p_answer or ol_norm(name) = v_norm or v_norm = any (aliases))
    order by (id = any (v_q.answers)) desc, (id = p_answer) desc, fame desc limit 1;
  end if;
  v_correct := v_e.id is not null and v_e.id = any (v_q.answers);
  insert into ol_answers (user_id, day, corner, question_id, entity_id, raw, correct)
  values (v_uid, v_day, p_corner, v_q.id, v_e.id, left(nullif(trim(p_answer), ''), 80), v_correct);
  select * into v_s from ol_scored(v_day) s where s.user_id = v_uid and s.corner = p_corner;
  select count(*) into v_answered from ol_answers where day = v_day and corner = p_corner;
  return jsonb_build_object(
    'correct', v_correct,
    'name', coalesce(v_e.name, nullif(trim(p_answer), '')),
    'points', v_s.points, 'share', v_s.share, 'answered', v_answered, 'provisional', v_answered < 20,
    'top', ol_top(v_day, p_corner, 5), 'pool', cardinality(v_q.answers),
    'example', case when v_correct then null else (select e.name from ol_entities e where e.id = any (v_q.answers) order by e.fame desc, e.name limit 1) end
  );
end $$;

-- Every accepted answer for a corner, most-said first — only once you've answered (or the day is over).
create function grandpix.ol_all_answers(p_day date, p_corner int) returns jsonb
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
declare v_uid uuid := auth.uid(); v_q uuid;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select question_id into v_q from ol_days where day = p_day and corner = p_corner;
  if v_q is null then raise exception 'question_not_found'; end if;
  if p_day >= ol_today_date() and not exists (select 1 from ol_answers where user_id = v_uid and day = p_day and corner = p_corner) then
    raise exception 'answer_first';
  end if;
  return (
    with n as (select count(*)::numeric as n from ol_answers where day = p_day and corner = p_corner)
    select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.c, 'share', case when n.n > 0 then round(t.c / n.n, 4) else 0 end) order by t.c desc, t.name), '[]')
    from (
      select e.name, (select count(*) from ol_answers a where a.day = p_day and a.corner = p_corner and a.correct and a.entity_id = e.id) as c
      from ol_questions q join ol_entities e on e.id = any (q.answers) where q.id = v_q
    ) t, n
  );
end $$;

-- Your day: total, rank, players beaten, streak, leaders.
create function grandpix.ol_results(p_day date default null) returns jsonb
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_day date := coalesce(p_day, ol_today_date());
  v_uid uuid := auth.uid();
  v_totals jsonb;
  v_streak int := 0;
  v_d date;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  with t as (select user_id, sum(points)::int as total from ol_scored(v_day) group by user_id)
  select jsonb_build_object(
    'players', count(*),
    'beaten', count(*) filter (where total < (select total from t where user_id = v_uid)),
    'rank', 1 + count(*) filter (where total > (select total from t where user_id = v_uid)),
    'total', (select total from t where user_id = v_uid)
  ) into v_totals from t;
  v_d := ol_today_date();
  if not exists (select 1 from ol_answers where user_id = v_uid and day = v_d) then v_d := v_d - 1; end if;
  while exists (select 1 from ol_answers where user_id = v_uid and day = v_d) loop
    v_streak := v_streak + 1; v_d := v_d - 1;
  end loop;
  return v_totals || jsonb_build_object('day', v_day, 'final', v_day < ol_today_date(), 'streak', v_streak);
end $$;

-- The weekly championship: your best 5 days of the week (Mon–Sun, UTC), for everyone or a group.
create function grandpix.ol_week(p_group uuid default null, p_day date default null) returns jsonb
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := coalesce(p_day, ol_today_date());
  v_start date := v_day - (extract(isodow from v_day)::int - 1);
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if p_group is not null and not grandpix.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return (
    with days as (select generate_series(v_start, least(v_start + 6, ol_today_date()), interval '1 day')::date as d),
    daily as (
      select s.user_id, d.d, sum(s.points)::int as pts
      from days d cross join lateral ol_scored(d.d) s
      where p_group is null or exists (select 1 from memberships m where m.group_id = p_group and m.user_id = s.user_id and m.left_at is null)
      group by s.user_id, d.d
    ),
    ranked as (select user_id, pts, row_number() over (partition by user_id order by pts desc) as rn from daily),
    totals as (select user_id, (sum(pts) filter (where rn <= 5))::int as total, count(*)::int as days from ranked group by user_id),
    ordered as (select t.*, rank() over (order by t.total desc) as pos from totals t)
    select jsonb_build_object(
      'week_start', v_start, 'players', (select count(*) from ordered),
      'me', (select jsonb_build_object('rank', pos, 'total', total, 'days', days) from ordered where user_id = v_uid),
      'leaders', coalesce((select jsonb_agg(jsonb_build_object('user_id', o.user_id, 'name', p.display_name, 'username', p.username, 'total', o.total, 'days', o.days, 'rank', o.pos) order by o.pos, p.display_name)
                           from (select * from ordered order by pos limit 20) o join profiles p on p.id = o.user_id), '[]')
    )
  );
end $$;

revoke execute on function grandpix.ol_scored(date), grandpix.ol_ensure_day(date), grandpix.ol_top(date, int, int) from public, anon, authenticated;
revoke execute on function grandpix.ol_today(), grandpix.ol_submit(int, text), grandpix.ol_all_answers(date, int), grandpix.ol_results(date), grandpix.ol_week(uuid, date) from public, anon;
grant execute on function grandpix.ol_today(), grandpix.ol_submit(int, text), grandpix.ol_all_answers(date, int), grandpix.ol_results(date), grandpix.ol_week(uuid, date) to authenticated;
grant execute on function grandpix.ol_today_date(), grandpix.ol_norm(text) to authenticated, service_role;
grant execute on function grandpix.ol_scored(date), grandpix.ol_ensure_day(date), grandpix.ol_top(date, int, int) to service_role;
