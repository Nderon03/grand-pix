-- Driver card extras: the art in the middle (helmet / car / race-number roundel), a background
-- pattern, an animated effect and an earned title. As with liveries, these columns only hold your
-- CHOICES: what you've unlocked (by level) and which titles you've earned (by badge) are checked
-- whenever the card is shown, so nothing can be faked through the API.
create schema if not exists grandpix;
set search_path = grandpix, extensions, public;

alter table grandpix.profiles
  add column if not exists card_art text,
  add column if not exists card_pattern text,
  add column if not exists card_effect text,
  add column if not exists card_title text;

alter table grandpix.profiles drop constraint if exists profiles_card_extras_check;
alter table grandpix.profiles add constraint profiles_card_extras_check check (
  (card_art is null or card_art ~ '^[a-z_]{2,20}$')
  and (card_pattern is null or card_pattern ~ '^[a-z_]{2,20}$')
  and (card_effect is null or card_effect ~ '^[a-z_]{2,20}$')
  and (card_title is null or card_title ~ '^[a-z_]{2,30}$')
);
grant update (card_art, card_pattern, card_effect, card_title) on grandpix.profiles to authenticated;
-- profiles are readable column by column (push tokens stay private): add the new ones
grant select (card_art, card_pattern, card_effect, card_title) on grandpix.profiles to authenticated;
