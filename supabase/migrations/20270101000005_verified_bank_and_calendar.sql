-- GRAND PIX lives in its own schema, `grandpix`, so it can share a Supabase project with another
-- app (it never touches the `public` schema). Moving it to its own project later = copy this schema.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

-- 1) OUTSIDE LINE: two sources, like the main game. Every question carries how to work its answers
--    out from the Jolpica history database (`check`); the Autopilot compares that with the
--    hand-checked list and only puts a question in the daily lap when they agree exactly.
--    New questions start OUT of rotation until they've been checked.
alter table grandpix.ol_entities add column jolpica text;
alter table grandpix.ol_questions
  add column "check" jsonb,
  add column pending text[] not null default '{}',  -- right answers the database doesn't have yet (a title clinched mid-season)
  add column verified_at timestamptz,
  add column verify_note text;                       -- why it's out of rotation
alter table grandpix.ol_questions alter column active set default false;

-- the admin sees the bank's state (players never read the bank: answers stay secret)
create policy ol_questions_admin_read on grandpix.ol_questions for select to authenticated using (grandpix.is_admin());
grant select on grandpix.ol_questions to authenticated;

-- 2) The calendar: players can see every upcoming weekend and its session times, even before its
--    card is built (questions, options and the entry list stay hidden until it's published).
drop policy if exists weekends_read on grandpix.weekends;
create policy weekends_read on grandpix.weekends for select to authenticated using (not cancelled or grandpix.is_admin());
create function grandpix.weekend_listed(w uuid) returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select exists (select 1 from grandpix.weekends where id = w and (not cancelled or grandpix.is_admin()))
$$;
drop policy if exists sessions_read on grandpix.sessions;
create policy sessions_read on grandpix.sessions for select to authenticated using (grandpix.weekend_listed(weekend_id));
revoke execute on function grandpix.weekend_listed(uuid) from public, anon;
grant execute on function grandpix.weekend_listed(uuid) to authenticated;
