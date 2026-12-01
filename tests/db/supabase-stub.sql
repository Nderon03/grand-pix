-- Just enough of Supabase for the migrations to run on plain Postgres in tests.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated, service_role;
create extension if not exists citext with schema extensions;
-- a neighbour app in the same project (like BOOKED IT): its own profiles table and sign-up trigger
create table if not exists public.profiles (id uuid primary key references auth.users (id) on delete cascade, display_name text not null default 'Neighbour');
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- an account that existed before GRAND PIX was installed
insert into auth.users (id, email, raw_user_meta_data) values ('11111111-1111-4111-8111-111111111111', 'earlybird@example.test', '{}');
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Like newer Supabase projects: NO automatic access to new tables — the migrations must grant it.
revoke execute on all functions in schema public from public;
alter default privileges in schema public revoke execute on functions from public;
