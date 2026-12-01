-- A day's OUTSIDE LINE lap only starts when all five corners can be filled with checked questions
-- (while the history check is still running, a half-empty lap would otherwise stick for the day).
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

create or replace function grandpix.ol_ensure_day(p_day date) returns void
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
    if v_q.id is null then return; end if; -- not enough checked questions yet: no lap today (yet)
    v_used_q := v_used_q || v_q.id;
    v_used_cats := v_used_cats || v_q.category;
  end loop;
  for i in 1 .. 5 loop
    insert into ol_days (day, corner, question_id) values (p_day, i, v_used_q[i]);
  end loop;
  update ol_questions set last_used = p_day where id = any (v_used_q);
end $$;
