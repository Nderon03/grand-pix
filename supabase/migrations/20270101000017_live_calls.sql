-- Live calls: a question picked while the session is on, in a short window after it starts
-- ("Live call: who leads after lap 25?", open for the first 10 minutes of the race). It scores like
-- any other question. Everyone's live calls stay hidden until the window closes.
-- Additive: two columns on questions; submit_pick / clear_pick / the picks policy learn the window.

alter table grandpix.questions
  add column if not exists live_offset_min int check (live_offset_min between 0 and 240),
  add column if not exists live_length_min int check (live_length_min between 1 and 60);

-- When a question's picks open and close: the live window, or the session's lock as before.
create or replace function grandpix.pick_window(p_question uuid) returns table (opens_at timestamptz, closes_at timestamptz)
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select case when qu.live_length_min is null then null
              else coalesce(s.moved_start, s.scheduled_start) + make_interval(mins => qu.live_offset_min) end,
         case when qu.live_length_min is null then s.locks_at
              else coalesce(s.moved_start, s.scheduled_start) + make_interval(mins => qu.live_offset_min + qu.live_length_min) end
  from grandpix.questions qu join grandpix.sessions s on s.id = qu.session_id where qu.id = p_question
$$;

create or replace function grandpix.submit_pick(p_question uuid, p_option uuid, p_push boolean default false, p_slot int default 1)
returns void language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_uid uuid := auth.uid();
  q record;
  w record;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select qu.id, qu.weekend_id, qu.session_id, qu.pushable, qu.picks_allowed, qu.status, qu.live_length_min, s.locks_at, s.cancelled, wk.status as weekend_status, wk.cancelled as weekend_cancelled
    into q from grandpix.questions qu join grandpix.sessions s on s.id = qu.session_id join grandpix.weekends wk on wk.id = qu.weekend_id
    where qu.id = p_question;
  if q.id is null or q.weekend_status = 'draft' then raise exception 'question_not_found' using errcode = 'P0002'; end if;
  select * into w from grandpix.pick_window(p_question);
  if q.live_length_min is not null then
    if now() < w.opens_at then raise exception 'not_live_yet' using errcode = 'P0001', hint = 'Live calls open when the session starts.'; end if;
    if now() >= w.closes_at or q.status <> 'open' or q.weekend_status <> 'published' or q.cancelled or q.weekend_cancelled then
      raise exception 'parc_ferme' using errcode = 'P0001', hint = 'This live call has closed.';
    end if;
  elsif now() >= q.locks_at or q.status <> 'open' or q.weekend_status <> 'published' or q.cancelled or q.weekend_cancelled then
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

create or replace function grandpix.clear_pick(p_question uuid, p_slot int default null) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if exists (select 1 from grandpix.pick_window(p_question) w where now() >= w.closes_at or (w.opens_at is not null and now() < w.opens_at)) then
    raise exception 'parc_ferme' using errcode = 'P0001';
  end if;
  delete from grandpix.picks where user_id = auth.uid() and question_id = p_question and (p_slot is null or slot = p_slot);
  -- an incomplete section is no longer confirmed
  delete from grandpix.pick_confirmations c using grandpix.questions qu
    where qu.id = p_question and c.session_id = qu.session_id and c.user_id = auth.uid();
end $$;

-- your own picks always; anyone's once that section is in Parc Fermé, and a live call once its window has closed
drop policy if exists picks_read on grandpix.picks;
create policy picks_read on grandpix.picks for select to authenticated
  using (user_id = auth.uid() or grandpix.is_admin() or exists (
    select 1 from grandpix.questions qu join grandpix.sessions s on s.id = qu.session_id
    where qu.id = question_id and s.locks_at <= now()
      and (qu.live_length_min is null or coalesce(s.moved_start, s.scheduled_start) + make_interval(mins => qu.live_offset_min + qu.live_length_min) <= now())
  ));

revoke execute on function grandpix.pick_window(uuid) from public, anon;
grant execute on function grandpix.pick_window(uuid) to authenticated, service_role;

-- Confirming a section: live calls aren't part of it (they can't be made until it's on).
create or replace function grandpix.confirm_picks(p_session uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_uid uuid := auth.uid(); v_needed int; v_mine int;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if exists (select 1 from grandpix.sessions where id = p_session and now() >= locks_at) then raise exception 'parc_ferme' using errcode = 'P0001'; end if;
  select coalesce(sum(picks_allowed), 0) into v_needed from grandpix.questions where session_id = p_session and status = 'open' and live_length_min is null;
  select count(*) into v_mine from grandpix.picks p join grandpix.questions q on q.id = p.question_id
    where p.user_id = v_uid and p.session_id = p_session and q.status = 'open' and q.live_length_min is null;
  if v_needed = 0 or v_mine < v_needed then raise exception 'picks_incomplete' using errcode = '22023'; end if;
  insert into grandpix.pick_confirmations (user_id, session_id) values (v_uid, p_session)
  on conflict (user_id, session_id) do update set confirmed_at = now();
end $$;

-- The reveal: a live call's split only once its window has closed.
create or replace function grandpix.pick_split(p_session uuid, p_group uuid default null)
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
    from grandpix.picks pk join grandpix.questions qu on qu.id = pk.question_id
    where pk.session_id = p_session
      and (qu.live_length_min is null or (select w.closes_at from grandpix.pick_window(qu.id) w) <= now())
      and (p_group is null or pk.user_id in (select m.user_id from grandpix.memberships m where m.group_id = p_group and m.left_at is null))
    group by pk.question_id, pk.option_id;
end $$;
