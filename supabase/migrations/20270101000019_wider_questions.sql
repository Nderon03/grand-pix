-- OUTSIDE LINE: every question must have at least 8 accepted answers (most have far more), so
-- nobody scores big on a question everyone knows. 61 narrow questions retire, 8 broad ones
-- move to easy, and 135 new wide questions join. New ones start switched off with no answers: the
-- autopilot works out their answers from the F1 history database and switches each one on when done.
-- The daily picker now skips any question with fewer than 8 answers.
set search_path = grandpix, extensions, public;

insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ferrari_drivers', 'easy', 'teams', 'driver', 'Name a driver who has raced for Ferrari.', '{}'::text[], '{"t":"team_drivers","team":"ferrari","from":1950,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('mclaren_drivers', 'easy', 'teams', 'driver', 'Name a driver who has raced for McLaren.', '{}'::text[], '{"t":"team_drivers","team":"mclaren","from":1966,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('williams_drivers', 'easy', 'teams', 'driver', 'Name a driver who has raced for Williams.', '{}'::text[], '{"t":"team_drivers","team":"williams","from":1977,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ferrari_winners', 'easy', 'teams', 'driver', 'Name a driver who has won a Grand Prix for Ferrari.', '{}'::text[], '{"t":"team_race_winners","team":"ferrari","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('wins_10', 'easy', 'records', 'driver', 'Name a driver with 10 or more Grand Prix wins.', '{}'::text[], '{"t":"career","stat":"wins","min":10,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_50', 'easy', 'records', 'driver', 'Name a driver with 50 or more podium finishes.', '{}'::text[], '{"t":"career","stat":"podiums","min":50,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('champions_since_1990', 'easy', 'champions', 'driver', 'Name a World Champion from 1990 onwards.', '{}'::text[], '{"t":"champions","from":1990,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('british_winners', 'easy', 'nations', 'driver', 'Name a British driver who has won a Grand Prix.', '{}'::text[], '{"t":"nationality_winners","nationality":"British","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('british_podiums', 'easy', 'nations', 'driver', 'Name a British driver who has finished on the podium.', '{}'::text[], '{"t":"career","stat":"podiums","min":1,"nationality":"British","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2024', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2024.', '{}'::text[], '{"t":"season_podiums","season":2024}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2022', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2022.', '{}'::text[], '{"t":"season_podiums","season":2022}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2021', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2021.', '{}'::text[], '{"t":"season_podiums","season":2021}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2020', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2020.', '{}'::text[], '{"t":"season_podiums","season":2020}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2019', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2019.', '{}'::text[], '{"t":"season_podiums","season":2019}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2018', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2018.', '{}'::text[], '{"t":"season_podiums","season":2018}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('calendar_2024', 'easy', 'circuits', 'circuit', 'Name a circuit on the 2024 F1 calendar.', '{}'::text[], '{"t":"calendar","season":2024}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('winning_teams_all', 'easy', 'teams', 'team', 'Name a team that has won a Grand Prix (since 1958).', '{}'::text[], '{"t":"winning_teams","from":1958,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('monaco_podiums', 'easy', 'circuits', 'driver', 'Name a driver who has finished on the podium at Monaco since 1990.', '{}'::text[], '{"t":"gp_podiums","circuit":"monaco","from":1990,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('williams_podiums', 'easy', 'teams', 'driver', 'Name a driver who has scored a podium for Williams.', '{}'::text[], '{"t":"team_podiums","team":"williams","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('red_bull_podiums', 'easy', 'teams', 'driver', 'Name a driver who has scored a podium for Red Bull Racing.', '{}'::text[], '{"t":"team_podiums","team":"red_bull","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('mercedes_podiums', 'easy', 'teams', 'driver', 'Name a driver who has scored a podium for Mercedes (any era).', '{}'::text[], '{"t":"team_podiums","team":"mercedes","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ferrari_podiums_2000', 'easy', 'teams', 'driver', 'Name a driver who has scored a podium for Ferrari since 2000.', '{}'::text[], '{"t":"team_podiums","team":"ferrari","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('mclaren_podiums_2000', 'easy', 'teams', 'driver', 'Name a driver who has scored a podium for McLaren since 2000.', '{}'::text[], '{"t":"team_podiums","team":"mclaren","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('champions_50s_60s', 'medium', 'eras', 'driver', 'Name a World Champion from the 1950s or 1960s.', '{}'::text[], '{"t":"champions","from":1950,"to":1969}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('champions_70s_80s', 'medium', 'eras', 'driver', 'Name a World Champion from the 1970s or 1980s.', '{}'::text[], '{"t":"champions","from":1970,"to":1989}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('three_titles', 'medium', 'champions', 'driver', U&'Name a driver with three or more Drivers\2019 titles.', '{}'::text[], '{"t":"champions","minTitles":3,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('wins_5_9', 'medium', 'records', 'driver', 'Name a driver who won between 5 and 9 Grands Prix.', '{}'::text[], '{"t":"career","stat":"wins","min":5,"max":9,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_10_49', 'medium', 'records', 'driver', 'Name a driver with between 10 and 49 podium finishes.', '{}'::text[], '{"t":"career","stat":"podiums","min":10,"max":49,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('poles_10', 'medium', 'records', 'driver', 'Name a driver with 10 or more pole positions.', '{}'::text[], '{"t":"career","stat":"poles","min":10,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('first_win_2000s', 'medium', 'records', 'driver', 'Name a driver who took their first Grand Prix win in 2000 or later.', '{}'::text[], '{"t":"first_win","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('german_podiums', 'medium', 'nations', 'driver', 'Name a German driver who has finished on the podium.', '{}'::text[], '{"t":"career","stat":"podiums","min":1,"nationality":"German","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('brazilian_podiums', 'medium', 'nations', 'driver', 'Name a Brazilian driver who has finished on the podium.', '{}'::text[], '{"t":"career","stat":"podiums","min":1,"nationality":"Brazilian","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('british_poles', 'medium', 'nations', 'driver', 'Name a British driver who has started a Grand Prix from pole.', '{}'::text[], '{"t":"career","stat":"poles","min":1,"nationality":"British","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2016', 'medium', 'seasons', 'driver', 'Name a driver who finished on the podium in 2016.', '{}'::text[], '{"t":"season_podiums","season":2016}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2014', 'medium', 'seasons', 'driver', 'Name a driver who finished on the podium in 2014.', '{}'::text[], '{"t":"season_podiums","season":2014}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2010', 'medium', 'seasons', 'driver', 'Name a driver who finished on the podium in 2010.', '{}'::text[], '{"t":"season_podiums","season":2010}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('calendar_2020', 'medium', 'circuits', 'circuit', 'Name a circuit that held a Grand Prix in 2020, the pandemic season.', '{}'::text[], '{"t":"calendar","season":2020}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('calendar_2015', 'medium', 'circuits', 'circuit', 'Name a circuit on the 2015 F1 calendar.', '{}'::text[], '{"t":"calendar","season":2015}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('spa_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at Spa since 2000.', '{}'::text[], '{"t":"gp_podiums","circuit":"spa","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('monza_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at Monza since 2000.', '{}'::text[], '{"t":"gp_podiums","circuit":"monza","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('montreal_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium in Montreal since 2000.', '{}'::text[], '{"t":"gp_podiums","circuit":"villeneuve","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('barcelona_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium in Barcelona since 2000.', '{}'::text[], '{"t":"gp_podiums","circuit":"catalunya","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('melbourne_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at the Australian Grand Prix in Melbourne.', '{}'::text[], '{"t":"gp_podiums","circuit":"albert_park","from":1996,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('bahrain_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium in Bahrain.', '{}'::text[], '{"t":"gp_podiums","circuit":"bahrain","from":2004,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('shanghai_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at the Chinese Grand Prix.', '{}'::text[], '{"t":"gp_podiums","circuit":"shanghai","from":2004,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('interlagos_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at Interlagos since 2000.', '{}'::text[], '{"t":"gp_podiums","circuit":"interlagos","from":2000,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('red_bull_ring_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at the Red Bull Ring.', '{}'::text[], '{"t":"gp_podiums","circuit":"red_bull_ring","from":2014,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('baku_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium in Baku.', '{}'::text[], '{"t":"gp_podiums","circuit":"baku","from":2016,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('yas_marina_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium in Abu Dhabi.', '{}'::text[], '{"t":"gp_podiums","circuit":"yas_marina","from":2009,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('austin_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at the Circuit of the Americas.', '{}'::text[], '{"t":"gp_podiums","circuit":"americas","from":2012,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('mexico_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won the Mexican Grand Prix in Mexico City.', '{}'::text[], '{"t":"gp_winners","circuit":"rodriguez","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('jordan_drivers', 'medium', 'teams', 'driver', U&'Name a driver who raced for Jordan (1991\20132005).', '{}'::text[], '{"t":"team_drivers","team":"jordan","from":1991,"to":2005}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('benetton_drivers', 'medium', 'teams', 'driver', U&'Name a driver who raced for Benetton (1986\20132001).', '{}'::text[], '{"t":"team_drivers","team":"benetton","from":1986,"to":2001}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('renault_drivers', 'medium', 'teams', 'driver', 'Name a driver who has raced for the Renault works team.', '{}'::text[], '{"t":"team_drivers","team":"renault","from":1977,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('mercedes_drivers_all', 'medium', 'teams', 'driver', 'Name a driver who has raced for Mercedes (any era).', '{}'::text[], '{"t":"team_drivers","team":"mercedes","from":1954,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('benetton_podiums', 'medium', 'teams', 'driver', 'Name a driver who scored a podium for Benetton.', '{}'::text[], '{"t":"team_podiums","team":"benetton","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('renault_podiums', 'medium', 'teams', 'driver', 'Name a driver who scored a podium for Renault.', '{}'::text[], '{"t":"team_podiums","team":"renault","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('lotus_podiums', 'medium', 'teams', 'driver', 'Name a driver who scored a podium for Lotus.', '{}'::text[], '{"t":"team_podiums","team":["team_lotus","lotus","lotus_f1"],"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('button_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who was Jenson Button\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"button","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('raikkonen_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who was Kimi R\00e4ikk\00f6nen\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"raikkonen","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('massa_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who was Felipe Massa\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"massa","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ricciardo_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who was Daniel Ricciardo\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"ricciardo","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('perez_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who has been Sergio P\00e9rez\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"perez","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('sainz_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who has been Carlos Sainz\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"sainz","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('hulkenberg_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who has been Nico H\00fclkenberg\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"hulkenberg","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('webber_teammates', 'medium', 'teammates', 'driver', U&'Name a driver who was Mark Webber\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"webber","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('runner_up_2000s', 'medium', 'champions', 'driver', 'Name a driver who finished runner-up in the championship between 2000 and 2009.', '{}'::text[], '{"t":"runner_up","from":2000,"to":2009}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('wins_2_4', 'hard', 'records', 'driver', 'Name a driver who won between 2 and 4 Grands Prix.', '{}'::text[], '{"t":"career","stat":"wins","min":2,"max":4,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_1', 'hard', 'records', 'driver', 'Name a driver who finished on the podium exactly once.', '{}'::text[], '{"t":"career","stat":"podiums","min":1,"max":1,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('poles_2_9', 'hard', 'records', 'driver', 'Name a driver with between 2 and 9 pole positions.', '{}'::text[], '{"t":"career","stat":"poles","min":2,"max":9,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('first_win_80s_90s', 'hard', 'eras', 'driver', 'Name a driver whose first Grand Prix win came in the 1980s or 1990s.', '{}'::text[], '{"t":"first_win","from":1980,"to":1999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('first_win_60s_70s', 'hard', 'eras', 'driver', 'Name a driver whose first Grand Prix win came in the 1960s or 1970s.', '{}'::text[], '{"t":"first_win","from":1960,"to":1979}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('runner_up_70s_80s', 'hard', 'eras', 'driver', 'Name a driver who finished runner-up in a 1970s or 1980s championship.', '{}'::text[], '{"t":"runner_up","from":1970,"to":1989}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('runner_up_50s_60s', 'hard', 'eras', 'driver', 'Name a driver who finished runner-up in a 1950s or 1960s championship.', '{}'::text[], '{"t":"runner_up","from":1950,"to":1969}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('winning_teams_70s_80s', 'hard', 'eras', 'team', 'Name a team that won a race in the 1970s or 1980s.', '{}'::text[], '{"t":"winning_teams","from":1970,"to":1989}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('italian_podiums', 'hard', 'nations', 'driver', 'Name an Italian driver who has finished on the podium.', '{}'::text[], '{"t":"career","stat":"podiums","min":1,"nationality":"Italian","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('french_podiums', 'hard', 'nations', 'driver', 'Name a French driver who has finished on the podium.', '{}'::text[], '{"t":"career","stat":"podiums","min":1,"nationality":"French","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2005', 'hard', 'seasons', 'driver', 'Name a driver who finished on the podium in 2005.', '{}'::text[], '{"t":"season_podiums","season":2005}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_2000', 'hard', 'seasons', 'driver', 'Name a driver who finished on the podium in 2000.', '{}'::text[], '{"t":"season_podiums","season":2000}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_1995', 'hard', 'seasons', 'driver', 'Name a driver who finished on the podium in 1995.', '{}'::text[], '{"t":"season_podiums","season":1995}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_1990', 'hard', 'seasons', 'driver', 'Name a driver who finished on the podium in 1990.', '{}'::text[], '{"t":"season_podiums","season":1990}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_1985', 'hard', 'eras', 'driver', 'Name a driver who finished on the podium in 1985.', '{}'::text[], '{"t":"season_podiums","season":1985}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('podiums_1977', 'hard', 'eras', 'driver', 'Name a driver who finished on the podium in 1977.', '{}'::text[], '{"t":"season_podiums","season":1977}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('winners_1985', 'hard', 'eras', 'driver', 'Name a race winner from the 1985 season.', '{}'::text[], '{"t":"season_winners","season":1985}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('winners_1977', 'hard', 'eras', 'driver', 'Name a race winner from the 1977 season.', '{}'::text[], '{"t":"season_winners","season":1977}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('calendar_2005', 'hard', 'circuits', 'circuit', 'Name a circuit on the 2005 F1 calendar.', '{}'::text[], '{"t":"calendar","season":2005}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('calendar_1995', 'hard', 'circuits', 'circuit', 'Name a circuit on the 1995 F1 calendar.', '{}'::text[], '{"t":"calendar","season":1995}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('calendar_1985', 'hard', 'circuits', 'circuit', 'Name a circuit on the 1985 F1 calendar.', '{}'::text[], '{"t":"calendar","season":1985}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('monza_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole at Monza since 1990.', '{}'::text[], '{"t":"gp_poles","circuit":"monza","from":1990,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('silverstone_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole at Silverstone since 1990.', '{}'::text[], '{"t":"gp_poles","circuit":"silverstone","from":1990,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('suzuka_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole at Suzuka.', '{}'::text[], '{"t":"gp_poles","circuit":"suzuka","from":1987,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('interlagos_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole at Interlagos.', '{}'::text[], '{"t":"gp_poles","circuit":"interlagos","from":1973,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('montreal_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole in Montreal.', '{}'::text[], '{"t":"gp_poles","circuit":"villeneuve","from":1978,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('hungaroring_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole at the Hungaroring.', '{}'::text[], '{"t":"gp_poles","circuit":"hungaroring","from":1986,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('imola_podiums', 'hard', 'circuits', 'driver', 'Name a driver who has finished on the podium at Imola.', '{}'::text[], '{"t":"gp_podiums","circuit":"imola","from":1980,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('zandvoort_podiums', 'hard', 'circuits', 'driver', 'Name a driver who has finished on the podium at Zandvoort.', '{}'::text[], '{"t":"gp_podiums","circuit":"zandvoort","from":1952,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('sepang_podiums', 'hard', 'circuits', 'driver', 'Name a driver who finished on the podium at Sepang.', '{}'::text[], '{"t":"gp_podiums","circuit":"sepang","from":1999,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('nurburgring_podiums', 'hard', 'circuits', 'driver', U&'Name a driver who finished on the podium at the N\00fcrburgring since 1984.', '{}'::text[], '{"t":"gp_podiums","circuit":"nurburgring","from":1984,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('hockenheim_podiums', 'hard', 'circuits', 'driver', 'Name a driver who finished on the podium at Hockenheim since 1990.', '{}'::text[], '{"t":"gp_podiums","circuit":"hockenheimring","from":1990,"to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('kyalami_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the South African Grand Prix at Kyalami.', '{}'::text[], '{"t":"gp_winners","circuit":"kyalami","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('watkins_glen_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the US Grand Prix at Watkins Glen.', '{}'::text[], '{"t":"gp_winners","circuit":"watkins_glen","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('brands_hatch_winners', 'hard', 'circuits', 'driver', 'Name a driver who won a Grand Prix at Brands Hatch.', '{}'::text[], '{"t":"gp_winners","circuit":"brands_hatch","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('paul_ricard_winners', 'hard', 'circuits', 'driver', 'Name a driver who won at Paul Ricard.', '{}'::text[], '{"t":"gp_winners","circuit":"ricard","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('osterreichring_winners', 'hard', 'circuits', 'driver', U&'Name a driver who won the Austrian Grand Prix at the \00d6sterreichring (1970\20131987).', '{}'::text[], '{"t":"gp_winners","circuit":"osterreichring","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('buenos_aires_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the Argentine Grand Prix in Buenos Aires.', '{}'::text[], '{"t":"gp_winners","circuit":"galvez","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('reims_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the French Grand Prix at Reims.', '{}'::text[], '{"t":"gp_winners","circuit":"reims","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('estoril_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the Portuguese Grand Prix at Estoril.', '{}'::text[], '{"t":"gp_winners","circuit":"estoril","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('adelaide_winners', 'hard', 'circuits', 'driver', U&'Name a driver who won the Australian Grand Prix in Adelaide (1985\20131995).', '{}'::text[], '{"t":"gp_winners","circuit":"adelaide","from":1950,"to":9999,"by":"driver"}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('minardi_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Minardi (1985\20132005).', '{}'::text[], '{"t":"team_drivers","team":"minardi","from":1985,"to":2005}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('sauber_drivers', 'hard', 'teams', 'driver', 'Name a driver who raced for Sauber between 1993 and 2005.', '{}'::text[], '{"t":"team_drivers","team":"sauber","from":1993,"to":2005}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('tyrrell_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Tyrrell (1970\20131998).', '{}'::text[], '{"t":"team_drivers","team":"tyrrell","from":1970,"to":1998}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ligier_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Ligier (1976\20131996).', '{}'::text[], '{"t":"team_drivers","team":"ligier","from":1976,"to":1996}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('lotus_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Team Lotus (1958\20131994).', '{}'::text[], '{"t":"team_drivers","team":"team_lotus","from":1958,"to":1994}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('brabham_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Brabham (1962\20131992).', '{}'::text[], '{"t":"team_drivers","team":"brabham","from":1962,"to":1992}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('toyota_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Toyota (2002\20132009).', '{}'::text[], '{"t":"team_drivers","team":"toyota","from":2002,"to":2009}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('force_india_drivers', 'hard', 'teams', 'driver', U&'Name a driver who raced for Force India (2008\20132018).', '{}'::text[], '{"t":"team_drivers","team":"force_india","from":2008,"to":2018}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('brabham_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Brabham.', '{}'::text[], '{"t":"team_podiums","team":"brabham","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('tyrrell_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Tyrrell.', '{}'::text[], '{"t":"team_podiums","team":"tyrrell","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ligier_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Ligier.', '{}'::text[], '{"t":"team_podiums","team":"ligier","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('barrichello_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Rubens Barrichello\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"barrichello","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('fisichella_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Giancarlo Fisichella\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"fisichella","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('heidfeld_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Nick Heidfeld\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"heidfeld","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('trulli_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Jarno Trulli\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"trulli","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('patrese_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Riccardo Patrese\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"patrese","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('alesi_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Jean Alesi\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"alesi","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('de_cesaris_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Andrea de Cesaris\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"de_cesaris","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('berger_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Gerhard Berger\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"berger","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('prost_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Alain Prost\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"prost","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('senna_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Ayrton Senna\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"senna","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('piquet_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Nelson Piquet\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"piquet","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('mansell_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Nigel Mansell\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"mansell","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('damon_hill_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who was Damon Hill\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"damon_hill","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('gasly_teammates', 'hard', 'teammates', 'driver', U&'Name a driver who has been Pierre Gasly\2019s teammate.', '{}'::text[], '{"t":"teammates","driver":"gasly","to":9999}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('williams_and_mclaren', 'hard', 'drivers', 'driver', 'Name a driver who has raced for both Williams and McLaren.', '{}'::text[], '{"t":"both_teams","teams":["williams","mclaren"]}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
insert into grandpix.ol_questions (key, difficulty, category, kind, prompt, answers, "check", pending, active) values ('ferrari_and_williams', 'hard', 'drivers', 'driver', 'Name a driver who has raced for both Ferrari and Williams.', '{}'::text[], '{"t":"both_teams","teams":["ferrari","williams"]}'::jsonb, array[]::text[], false)
  on conflict (key) do nothing;
update grandpix.ol_questions set difficulty = 'easy' where key = 'podiums_2023';
update grandpix.ol_questions set difficulty = 'easy' where key = 'monaco_winners';
update grandpix.ol_questions set difficulty = 'easy' where key = 'silverstone_winners';
update grandpix.ol_questions set difficulty = 'easy' where key = 'silverstone_podiums';
update grandpix.ol_questions set difficulty = 'easy' where key = 'monza_winners';
update grandpix.ol_questions set difficulty = 'easy' where key = 'spa_winners';
update grandpix.ol_questions set difficulty = 'easy' where key = 'mclaren_winners';
update grandpix.ol_questions set difficulty = 'easy' where key = 'red_bull_drivers';
update grandpix.ol_questions set active = false, "check" = null, verify_note = 'Retired from the bank'
where key in ('four_titles', 'german_champions', 'brazilian_champions', 'finnish_champions', 'williams_champions', 'red_bull_champions', 'champions_70s', 'champions_80s', 'champions_2000s', 'podiums_100', 'german_winners', 'finnish_winners', 'brazilian_winners', 'australian_winners', 'austrian_winners', 'swedish_winners', 'first_win_2020s', 'first_win_2010s', 'winning_teams_90s', 'winners_now', 'poles_now', 'winners_2025', 'poles_2025', 'winners_2024', 'winners_2021', 'poles_2022', 'austin_winners', 'baku_winners', 'abu_dhabi_winners', 'abu_dhabi_poles', 'istanbul_winners', 'mercedes_winners', 'red_bull_winners', 'renault_winners', 'benetton_winners', 'cooper_winners', 'brm_winners', 'force_india_podiums', 'toro_rosso_podiums', 'jordan_podiums', 'williams_podiums_hybrid', 'mercedes_drivers', 'alpine_drivers', 'aston_drivers', 'alonso_teams', 'hamilton_teams', 'raikkonen_teams', 'vettel_teams', 'perez_teams', 'hulkenberg_teams', 'ricciardo_teams', 'sainz_teams', 'button_teams', 'schumacher_teams', 'hamilton_teammates', 'leclerc_teammates', 'norris_teammates', 'russell_teammates', 'red_bull_and_toro_rosso', 'williams_and_mercedes', 'renault_and_ferrari');

create or replace function grandpix.ol_ensure_day(p_day date) returns void
language plpgsql security definer set search_path = grandpix, extensions, public as $$
declare
  v_plan text[] := array['easy', 'easy', 'medium', 'medium', 'hard'];
  v_used_cats text[] := '{}';
  v_used_q uuid[] := '{}';
  v_q record;
  i int;
begin
  if exists (select 1 from ol_days where day = p_day) then return; end if;
  perform pg_advisory_xact_lock(hashtext('ol:' || p_day));
  if exists (select 1 from ol_days where day = p_day) then return; end if;
  for i in 1 .. 5 loop
    select q.id, q.category into v_q
    from ol_questions q
    where q.active and q.difficulty = v_plan[i] and not (q.id = any (v_used_q))
      and cardinality(q.answers) >= 8 -- too few answers and everyone gets it: no points worth having
    order by (q.category = any (v_used_cats)), q.last_used nulls first, random()
    limit 1;
    if v_q.id is null then return; end if; -- not enough checked questions yet: no lap today (yet)
    v_used_q := v_used_q || v_q.id;
    v_used_cats := v_used_cats || v_q.category;
  end loop;
  for i in 1 .. 5 loop
    insert into ol_days (day, corner, question_id) values (p_day, i, v_used_q[i]);
  end loop;
  update ol_questions set last_used = p_day where id = any (v_used_q);
end $$;
