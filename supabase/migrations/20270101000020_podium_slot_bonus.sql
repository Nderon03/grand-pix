-- Podium: a driver in the exact place you put them now scores more than one on the podium in the
-- wrong place. New cards (from next season) get slot_bonus 10; cards already played keep 0, so
-- nobody's past points change.
set search_path = grandpix, extensions, public;

alter table grandpix.questions add column if not exists slot_bonus int not null default 0 check (slot_bonus between 0 and 200);
