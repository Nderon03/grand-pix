-- OUTSIDE LINE's history checks download a lot of old F1 data (one request per season), and the free
-- history database only allows a few hundred requests an hour. Finished seasons never change, so the
-- Autopilot keeps what it has downloaded here and only fetches what's missing, a little each run.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

create table if not exists grandpix.history_cache (
  path text primary key,          -- e.g. /1962/driverStandings.json (all pages merged)
  body jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table grandpix.history_cache enable row level security;
revoke all on grandpix.history_cache from anon, authenticated;
grant all on grandpix.history_cache to service_role;
