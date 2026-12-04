-- Weekly battles: each week you can take on one friend. A battle is on for both of you; the week's
-- points decide it and your record against each friend builds up over the weeks.
-- Additive: a new table and two functions; nothing existing changes.

create table if not exists grandpix.battles (
  -- the Monday (UTC) the week starts
  week date not null,
  user_a uuid not null references grandpix.profiles (id) on delete cascade,
  user_b uuid not null references grandpix.profiles (id) on delete cascade,
  started_by uuid not null references grandpix.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (week, user_a, user_b),
  check (user_a < user_b),
  check (started_by = user_a or started_by = user_b)
);
create index if not exists battles_user_b on grandpix.battles (user_b, week);

alter table grandpix.battles enable row level security;
revoke all on grandpix.battles from anon, authenticated;
grant select on grandpix.battles to authenticated;
grant all on grandpix.battles to service_role;
drop policy if exists battles_own on grandpix.battles;
create policy battles_own on grandpix.battles for select to authenticated using (auth.uid() in (user_a, user_b));

-- This week's Monday (UTC).
create or replace function grandpix.battle_week() returns date
language sql stable set search_path = grandpix, extensions, public as $$
  select date_trunc('week', now() at time zone 'utc')::date
$$;

-- Take on a friend this week. One battle each a week; it's on for both of you.
create or replace function grandpix.start_battle(p_friend uuid) returns date
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_me uuid := auth.uid();
  v_week date := grandpix.battle_week();
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_friend is null or p_friend = v_me or not exists (
    select 1 from grandpix.friendships where user_a = least(v_me, p_friend) and user_b = greatest(v_me, p_friend) and status = 'accepted'
  ) then
    raise exception 'not_friends' using errcode = '22023';
  end if;
  -- one at a time per week, so two people can't grab the same friend at once
  perform pg_advisory_xact_lock(hashtext('battle:' || v_week::text));
  if exists (select 1 from grandpix.battles where week = v_week and v_me in (user_a, user_b)) then
    raise exception 'already_battling' using errcode = 'P0001';
  end if;
  if exists (select 1 from grandpix.battles where week = v_week and p_friend in (user_a, user_b)) then
    raise exception 'friend_busy' using errcode = 'P0001';
  end if;
  insert into grandpix.battles (week, user_a, user_b, started_by) values (v_week, least(v_me, p_friend), greatest(v_me, p_friend), v_me);
  return v_week;
end $$;

revoke execute on function grandpix.start_battle(uuid), grandpix.battle_week() from public, anon;
grant execute on function grandpix.start_battle(uuid), grandpix.battle_week() to authenticated, service_role;
