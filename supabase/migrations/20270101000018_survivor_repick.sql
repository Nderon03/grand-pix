-- SURVIVOR: any driver, any week. Players can now pick the same driver again; barring repeats
-- just made everyone save the weakest drivers for last. Same function as before, minus that check.
set search_path = grandpix, extensions, public;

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
  insert into grandpix.survivor_picks (user_id, season_id, weekend_id, driver_id) values (v_me, w.season_id, p_weekend, p_driver)
  on conflict (user_id, weekend_id) do update set driver_id = excluded.driver_id, picked_at = now();
end $$;
revoke execute on function grandpix.survivor_pick(uuid, text) from public, anon;
grant execute on function grandpix.survivor_pick(uuid, text) to authenticated;
