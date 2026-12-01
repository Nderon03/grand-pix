-- Badges you choose to show off on your driver profile (up to three). Anyone viewing it only sees
-- the ones you've really earned: badges are worked out from settled scores, never stored.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

alter table grandpix.profiles add column if not exists showcase text[] not null default '{}';
alter table grandpix.profiles drop constraint if exists profiles_showcase_check;
alter table grandpix.profiles add constraint profiles_showcase_check
  check (cardinality(showcase) <= 3 and array_to_string(showcase, ',') ~ '^[a-z_,]*$');
grant update (showcase) on grandpix.profiles to authenticated;
