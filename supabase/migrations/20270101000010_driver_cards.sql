-- Driver card customisation: livery, helmet design, race number, a team-radio line, the driver you
-- back. Which ones you've unlocked is checked when the card is shown (from your level, worked out
-- from settled scores), so these columns only hold your choices.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

alter table grandpix.profiles
  add column if not exists livery text,
  add column if not exists helmet text,
  add column if not exists car_number smallint,
  add column if not exists tagline text,
  add column if not exists fav_driver text;

alter table grandpix.profiles drop constraint if exists profiles_card_check;
alter table grandpix.profiles add constraint profiles_card_check check (
  (livery is null or livery ~ '^[a-z_]{2,20}$')
  and (helmet is null or helmet ~ '^[a-z_]{2,20}$')
  and (car_number is null or car_number between 1 and 99)
  and (tagline is null or char_length(tagline) <= 40)
  and (fav_driver is null or fav_driver ~ '^[a-z0-9_]{2,40}$')
);
grant update (livery, helmet, car_number, tagline, fav_driver) on grandpix.profiles to authenticated;
