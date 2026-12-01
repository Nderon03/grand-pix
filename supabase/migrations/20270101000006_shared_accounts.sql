-- GRAND PIX shares its user accounts with whatever else lives in the same Supabase project (BOOKED IT).
-- Every account needs a GRAND PIX profile: new sign-ups get one from the trigger (whichever app they
-- signed up in), and accounts that existed before GRAND PIX was installed get one here.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

create or replace function grandpix.create_profile(p_id uuid, p_email text, p_meta jsonb) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_name text := nullif(trim(coalesce(p_meta->>'display_name', p_meta->>'full_name', p_meta->>'name', '')), '');
  v_wanted text := lower(regexp_replace(coalesce(p_meta->>'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  v_base text;
  v_username text;
  v_try int := 0;
begin
  if exists (select 1 from grandpix.profiles where id = p_id) then return; end if;
  v_base := left(coalesce(nullif(v_wanted, ''), lower(regexp_replace(coalesce(v_name, split_part(coalesce(p_email, ''), '@', 1), 'racer'), '[^a-zA-Z0-9_]', '', 'g'))), 15);
  if char_length(v_base) < 3 then v_base := 'racer'; end if;
  v_username := case when char_length(v_wanted) between 3 and 20 then v_wanted else v_base end;
  while exists (select 1 from grandpix.profiles where username = v_username) loop
    v_try := v_try + 1;
    v_username := v_base || lpad(floor(random() * 10000)::int::text, 4, '0');
    if v_try > 20 then v_username := 'r' || left(replace(p_id::text, '-', ''), 19); exit; end if;
  end loop;
  insert into grandpix.profiles (id, display_name, username, name_set)
  values (p_id, left(coalesce(v_name, nullif(split_part(coalesce(p_email, ''), '@', 1), ''), 'New racer'), 30), v_username, v_name is not null)
  on conflict do nothing;
end $$;

create or replace function grandpix.handle_new_user() returns trigger
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  perform grandpix.create_profile(new.id, new.email, coalesce(new.raw_user_meta_data, '{}'::jsonb));
  return new;
end $$;

-- accounts that already exist (e.g. BOOKED IT players): a GRAND PIX profile each, asked for a name on first visit
select grandpix.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u;

-- safety net: the app calls this if a signed-in account somehow has no profile yet
create or replace function grandpix.ensure_profile() returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  perform grandpix.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = auth.uid();
end $$;

revoke execute on function grandpix.create_profile(uuid, text, jsonb), grandpix.handle_new_user() from public, anon, authenticated;
revoke execute on function grandpix.ensure_profile() from public, anon;
grant execute on function grandpix.ensure_profile() to authenticated;
