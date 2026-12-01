-- SURVIVOR: one driver per race weekend who has to finish on the podium. No driver twice in a season.
-- Miss the podium (or miss a weekend once you're in) and you're out; last one standing wins.
--
-- This table only holds picks. Who's still in is worked out from the settled race podium question
-- (src/lib/survivor.ts), so it can never disagree with the results. Your own picks are always
-- visible to you; everyone else's appear once that race has locked.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

create table if not exists grandpix.survivor_picks (
  user_id uuid not null references grandpix.profiles (id) on delete cascade,
  season_id uuid not null references grandpix.seasons (id) on delete cascade,
  weekend_id uuid not null references grandpix.weekends (id) on delete cascade,
  driver_id text not null references grandpix.drivers (id),
  picked_at timestamptz not null default now(),
  primary key (user_id, weekend_id)
);
create index if not exists survivor_picks_season_idx on grandpix.survivor_picks (season_id);
alter table grandpix.survivor_picks enable row level security;
revoke all on grandpix.survivor_picks from anon, authenticated;
grant select on grandpix.survivor_picks to authenticated;
grant all on grandpix.survivor_picks to service_role;

-- the race's lock time for a weekend (null if it has no race session)
create or replace function grandpix.survivor_locks_at(p_weekend uuid) returns timestamptz
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select locks_at from grandpix.sessions where weekend_id = p_weekend and kind = 'race'
$$;
revoke execute on function grandpix.survivor_locks_at(uuid) from public, anon;
grant execute on function grandpix.survivor_locks_at(uuid) to authenticated;

drop policy if exists survivor_read on grandpix.survivor_picks;
create policy survivor_read on grandpix.survivor_picks for select to authenticated
  using (user_id = auth.uid() or now() >= coalesce(grandpix.survivor_locks_at(weekend_id), 'infinity'::timestamptz));

-- Make or change your pick for a weekend, up to lights out.
create or replace function grandpix.survivor_pick(p_weekend uuid, p_driver text) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_me uuid := auth.uid();
  w grandpix.weekends;
  v_lock timestamptz;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into w from grandpix.weekends where id = p_weekend;
  if w.id is null or w.status <> 'published' or w.cancelled then raise exception 'weekend_not_open' using errcode = '22023'; end if;
  v_lock := grandpix.survivor_locks_at(p_weekend);
  if v_lock is null or now() >= v_lock then raise exception 'picks_locked' using errcode = 'P0001'; end if;
  if not exists (select 1 from grandpix.weekend_entries where weekend_id = p_weekend and driver_id = p_driver) then
    raise exception 'driver_not_entered' using errcode = '22023';
  end if;
  -- no driver twice in a season (a pick on a cancelled race, or a race whose podium was voided, is handed back)
  if exists (
    select 1 from grandpix.survivor_picks sp
    join grandpix.weekends ow on ow.id = sp.weekend_id
    where sp.user_id = v_me and sp.season_id = w.season_id and sp.driver_id = p_driver and sp.weekend_id <> p_weekend
      and not ow.cancelled
      and not exists (select 1 from grandpix.questions qq where qq.weekend_id = ow.id and qq.key = 'r_podium' and qq.status = 'void')
  ) then
    raise exception 'driver_used' using errcode = 'P0001';
  end if;
  insert into grandpix.survivor_picks (user_id, season_id, weekend_id, driver_id) values (v_me, w.season_id, p_weekend, p_driver)
  on conflict (user_id, weekend_id) do update set driver_id = excluded.driver_id, picked_at = now();
end $$;
revoke execute on function grandpix.survivor_pick(uuid, text) from public, anon;
grant execute on function grandpix.survivor_pick(uuid, text) to authenticated;
