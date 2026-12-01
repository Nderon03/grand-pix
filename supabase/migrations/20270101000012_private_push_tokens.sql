-- Push details are private. Everyone could read every profile column, including push_token (the
-- address a phone gets notifications on). Now signed-in users can read every column EXCEPT that
-- one; the autopilot uses the service role and is unaffected.
--
-- Deploy the app BEFORE applying this: older app builds read profiles with select('*'), which
-- this makes fail. New profile columns must be added to the grant below to be readable.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

revoke select on grandpix.profiles from anon, authenticated;
grant select (id, display_name, username, name_set, is_admin, spoiler_free, created_at,
              showcase, livery, helmet, car_number, tagline, fav_driver)
  on grandpix.profiles to authenticated;
