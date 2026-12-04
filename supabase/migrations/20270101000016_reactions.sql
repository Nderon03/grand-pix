-- Reactions: an emoji on a friend's or group mate's pick, once it has locked (a Push Lap, once its section is in Parc Fermé).
-- One reaction per person per pick: change it or take it back any time. Only people connected to
-- the pick's owner (friends, or in a group together) can react or see them.
-- Additive: a new table and three functions; nothing existing changes.

create table if not exists grandpix.reactions (
  owner uuid not null references grandpix.profiles (id) on delete cascade,
  -- what was reacted to: 'push:<session id>', someone's Push Lap in that section
  target text not null check (char_length(target) <= 80),
  author uuid not null references grandpix.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '😂', '🤡', '🧠', '😱', '🐐')),
  created_at timestamptz not null default now(),
  primary key (owner, target, author),
  check (owner <> author)
);
create index if not exists reactions_target on grandpix.reactions (target);
create index if not exists reactions_author on grandpix.reactions (author);

-- Friends (accepted) or in a group together right now.
create or replace function grandpix.connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = grandpix, extensions, public as $$
  select exists (select 1 from grandpix.friendships where user_a = least(a, b) and user_b = greatest(a, b) and status = 'accepted')
      or exists (select 1 from grandpix.memberships m1 join grandpix.memberships m2 on m2.group_id = m1.group_id
                 where m1.user_id = a and m2.user_id = b and m1.left_at is null and m2.left_at is null)
$$;

-- Is there a locked pick of the owner's behind this target?
create or replace function grandpix.reaction_target_open(p_owner uuid, p_target text) returns boolean
language plpgsql stable security definer set search_path = grandpix, extensions, public as $$
begin
  if p_target ~ '^push:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return exists (select 1 from grandpix.picks p join grandpix.sessions s on s.id = p.session_id
                   where p.user_id = p_owner and p.is_push and s.id = substring(p_target from 6)::uuid and s.locks_at <= now());
  end if;
  return false;
end $$;

alter table grandpix.reactions enable row level security;
revoke all on grandpix.reactions from anon, authenticated;
grant select on grandpix.reactions to authenticated;
grant all on grandpix.reactions to service_role;
drop policy if exists reactions_read on grandpix.reactions;
create policy reactions_read on grandpix.reactions for select to authenticated
  using (auth.uid() in (owner, author) or grandpix.connected(auth.uid(), owner));

-- React to someone's pick (p_emoji null takes your reaction back).
create or replace function grandpix.react(p_owner uuid, p_target text, p_emoji text) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_owner is null or p_owner = v_me or not grandpix.connected(v_me, p_owner) then
    raise exception 'not_connected' using errcode = '22023';
  end if;
  if p_emoji is null then
    delete from grandpix.reactions where owner = p_owner and target = p_target and author = v_me;
    return;
  end if;
  if not grandpix.reaction_target_open(p_owner, p_target) then
    raise exception 'not_locked_yet' using errcode = 'P0001';
  end if;
  insert into grandpix.reactions (owner, target, author, emoji) values (p_owner, p_target, v_me, p_emoji)
  on conflict (owner, target, author) do update set emoji = excluded.emoji, created_at = now();
end $$;

revoke execute on function grandpix.react(uuid, text, text), grandpix.connected(uuid, uuid), grandpix.reaction_target_open(uuid, text) from public, anon;
grant execute on function grandpix.react(uuid, text, text), grandpix.connected(uuid, uuid) to authenticated, service_role;
grant execute on function grandpix.reaction_target_open(uuid, text) to service_role;
