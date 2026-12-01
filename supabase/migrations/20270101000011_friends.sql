-- Friends: send a request, they accept. One row per pair (smaller id first), so a pair can never
-- have two friendships. Only the two people involved can see it.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

create table if not exists grandpix.friendships (
  user_a uuid not null references grandpix.profiles (id) on delete cascade,
  user_b uuid not null references grandpix.profiles (id) on delete cascade,
  requested_by uuid not null references grandpix.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b),
  check (requested_by = user_a or requested_by = user_b)
);
create index if not exists friendships_b_idx on grandpix.friendships (user_b);
alter table grandpix.friendships enable row level security;
revoke all on grandpix.friendships from anon, authenticated;
grant select on grandpix.friendships to authenticated;
grant all on grandpix.friendships to service_role;
drop policy if exists friendships_own on grandpix.friendships;
create policy friendships_own on grandpix.friendships for select to authenticated
  using (auth.uid() in (user_a, user_b));

-- Ask to be friends. If they'd already asked you, this accepts it instead.
create or replace function grandpix.friend_request(p_user uuid) returns text
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_me uuid := auth.uid();
  v_a uuid := least(v_me, p_user);
  v_b uuid := greatest(v_me, p_user);
  f grandpix.friendships;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_user is null or p_user = v_me or not exists (select 1 from grandpix.profiles where id = p_user) then
    raise exception 'invalid_user' using errcode = '22023';
  end if;
  select * into f from grandpix.friendships where user_a = v_a and user_b = v_b;
  if f.user_a is not null then
    if f.status = 'accepted' then return 'friends'; end if;
    if f.requested_by = v_me then return 'requested'; end if;
    update grandpix.friendships set status = 'accepted', accepted_at = now() where user_a = v_a and user_b = v_b;
    return 'friends';
  end if;
  -- no spamming: at most 50 requests waiting on other people
  if (select count(*) from grandpix.friendships where requested_by = v_me and status = 'pending') >= 50 then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;
  insert into grandpix.friendships (user_a, user_b, requested_by) values (v_a, v_b, v_me);
  return 'requested';
end $$;

-- Accept or decline a request someone sent you.
create or replace function grandpix.friend_respond(p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_accept then
    update grandpix.friendships set status = 'accepted', accepted_at = now()
    where user_a = least(v_me, p_user) and user_b = greatest(v_me, p_user) and status = 'pending' and requested_by = p_user;
  else
    delete from grandpix.friendships
    where user_a = least(v_me, p_user) and user_b = greatest(v_me, p_user) and status = 'pending' and requested_by = p_user;
  end if;
end $$;

-- Unfriend, or cancel a request you sent.
create or replace function grandpix.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  delete from grandpix.friendships where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user);
end $$;

revoke execute on function grandpix.friend_request(uuid), grandpix.friend_respond(uuid, boolean), grandpix.friend_remove(uuid) from public, anon;
grant execute on function grandpix.friend_request(uuid), grandpix.friend_respond(uuid, boolean), grandpix.friend_remove(uuid) to authenticated;
