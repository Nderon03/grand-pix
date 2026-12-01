-- GRAND PIX lives in its own schema, `grandpix`, so it can share a Supabase project with another
-- app (it never touches the `public` schema). Moving it to its own project later = copy this schema.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

-- Autopilot support: what it needs to remember between runs, and the admin queue.

alter table grandpix.drivers add column code text;
alter table grandpix.weekends add column circuit text;
alter table grandpix.sessions
  add column openf1_key int,                  -- OpenF1 session_key once found
  add column last_checked_at timestamptz,     -- last results check (re-checked hourly for 7 days)
  add column settle_note text;                -- why it isn't published yet ("1 question not settled…")

-- The admin queue: questions a person has to answer (Driver of the Day, sources disagree, …),
-- with what the sources suggested.
alter table grandpix.questions
  add column needs_admin boolean not null default false,
  add column needs_reason text,
  add column suggestion jsonb;
create index questions_needs_admin on grandpix.questions (needs_admin) where needs_admin;

-- Admin answers a queued question (or voids it). Goes in as an admin report; the next settle run
-- (or "Settle now") uses it.
create function grandpix.admin_answer(p_question uuid, p_option_ids uuid[], p_void boolean default false) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_admin() then raise exception 'admins_only' using errcode = '42501'; end if;
  if not p_void and exists (select unnest(p_option_ids) except select id from grandpix.options where question_id = p_question) then
    raise exception 'invalid_option' using errcode = '22023';
  end if;
  insert into grandpix.result_reports (question_id, source, answer, is_admin, created_by)
  values (p_question, 'admin', case when p_void then '"void"'::jsonb else to_jsonb(p_option_ids) end, true, auth.uid());
  update grandpix.questions set needs_admin = false where id = p_question;
  insert into grandpix.audit_log (actor, action, weekend_id, details)
  select auth.uid(), 'admin_answer', weekend_id, jsonb_build_object('question', p_question, 'void', p_void) from grandpix.questions where id = p_question;
end $$;

-- Emergency lock (spoilers leaked): Parc Fermé for a section right now.
create function grandpix.admin_lock_now(p_session uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if not grandpix.is_admin() then raise exception 'admins_only' using errcode = '42501'; end if;
  update grandpix.sessions set locked_early_at = now() where id = p_session and locks_at > now();
  insert into grandpix.audit_log (actor, action, weekend_id, details)
  select auth.uid(), 'emergency_lock', weekend_id, jsonb_build_object('session', p_session) from grandpix.sessions where id = p_session;
end $$;

revoke execute on function grandpix.admin_answer(uuid, uuid[], boolean), grandpix.admin_lock_now(uuid) from public, anon;
grant execute on function grandpix.admin_answer(uuid, uuid[], boolean), grandpix.admin_lock_now(uuid) to authenticated;
