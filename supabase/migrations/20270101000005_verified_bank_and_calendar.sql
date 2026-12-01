-- 1) OUTSIDE LINE: two sources, like the main game. Every question carries how to work its answers
--    out from the Jolpica history database (`check`); the Autopilot compares that with the
--    hand-checked list and only puts a question in the daily lap when they agree exactly.
--    New questions start OUT of rotation until they've been checked.
alter table public.ol_entities add column jolpica text;
alter table public.ol_questions
  add column "check" jsonb,
  add column pending text[] not null default '{}',  -- right answers the database doesn't have yet (a title clinched mid-season)
  add column verified_at timestamptz,
  add column verify_note text;                       -- why it's out of rotation
alter table public.ol_questions alter column active set default false;

-- the admin sees the bank's state (players never read the bank: answers stay secret)
create policy ol_questions_admin_read on public.ol_questions for select to authenticated using (public.is_admin());
grant select on public.ol_questions to authenticated;

-- 2) The calendar: players can see every upcoming weekend and its session times, even before its
--    card is built (questions, options and the entry list stay hidden until it's published).
drop policy if exists weekends_read on public.weekends;
create policy weekends_read on public.weekends for select to authenticated using (not cancelled or public.is_admin());
create function public.weekend_listed(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.weekends where id = w and (not cancelled or public.is_admin()))
$$;
drop policy if exists sessions_read on public.sessions;
create policy sessions_read on public.sessions for select to authenticated using (public.weekend_listed(weekend_id));
revoke execute on function public.weekend_listed(uuid) from public, anon;
grant execute on function public.weekend_listed(uuid) to authenticated;
