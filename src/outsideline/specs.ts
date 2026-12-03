/**
 * OUTSIDE LINE questions, written as RULES rather than answer lists. scripts/build-bank.ts works
 * every answer out from the Jolpica history database with the same checker the Autopilot uses each
 * week (supabase/functions/_shared/auto/verify.ts), so the bank can never disagree with the record
 * books. All-time facts run to the end of the last complete season so they don’t change mid-race-weekend;
 * the Autopilot extends them by itself when a season ends, and keeps the "this season" ones current.
 *
 * Variety rule: no two questions should feel the same. Each angle (champions, seasons, circuits,
 * teams, teammates, records…) gets a handful of questions, never a ladder of year ranges.
 */
import type { BankQuestion, Check, EntityKind } from '@game/bankTypes.ts';

export type Spec = Omit<BankQuestion, 'answers'> & { pending?: string[] };
const q = (key: string, difficulty: BankQuestion['difficulty'], category: string, kind: EntityKind, prompt: string, check: Check, pending?: string[]): Spec =>
  ({ key, difficulty, category, kind, prompt, check, ...(pending ? { pending } : {}) });
/**
 * All-time questions run to the last COMPLETE season and extend themselves when a season ends (the
 * Autopilot adds the new answers). Questions with a year in them are fixed to it.
 */
const T = 9999;

export const SPECS: Spec[] = [
  // ── Champions ─────────────────────────────────────────────────────────────────────────────
  q('champions', 'easy', 'champions', 'driver', 'Name a Formula 1 World Drivers’ Champion.', { t: 'champions' }, ['antonelli']),
  q('four_titles', 'medium', 'champions', 'driver', 'Name a driver with four or more Drivers’ titles.', { t: 'champions', minTitles: 4, to: T }),
  q('multi_champions', 'medium', 'champions', 'driver', 'Name a driver who won the Drivers’ title more than once.', { t: 'champions', minTitles: 2, to: T }),
  q('one_title_champions', 'hard', 'champions', 'driver', 'Name a World Champion who won the title exactly once.', { t: 'champions', minTitles: 1, maxTitles: 1, to: T }),
  q('british_champions', 'easy', 'champions', 'driver', 'Name a British World Drivers’ Champion.', { t: 'champions', nationality: 'British', to: T }),
  q('german_champions', 'medium', 'champions', 'driver', 'Name a German World Drivers’ Champion.', { t: 'champions', nationality: 'German', to: T }),
  q('brazilian_champions', 'medium', 'champions', 'driver', 'Name a Brazilian World Champion.', { t: 'champions', nationality: 'Brazilian', to: T }),
  q('finnish_champions', 'medium', 'champions', 'driver', 'Name a Finnish World Champion.', { t: 'champions', nationality: 'Finnish', to: T }),
  q('american_champions', 'hard', 'champions', 'driver', 'Name an American World Drivers’ Champion.', { t: 'champions', nationality: 'American', to: T }),
  q('ferrari_champions', 'medium', 'teams', 'driver', 'Name a driver who won the Drivers’ title with Ferrari.', { t: 'champions', team: 'ferrari', to: T }),
  q('mclaren_champions', 'medium', 'teams', 'driver', 'Name a driver who won the Drivers’ title with McLaren.', { t: 'champions', team: 'mclaren', to: T }),
  q('williams_champions', 'hard', 'teams', 'driver', 'Name a driver who won the Drivers’ title with Williams.', { t: 'champions', team: 'williams', to: T }),
  q('red_bull_champions', 'easy', 'teams', 'driver', 'Name a driver who won the Drivers’ title with Red Bull.', { t: 'champions', team: 'red_bull', to: T }),
  q('champions_70s', 'hard', 'eras', 'driver', 'Name a driver who won the World Championship in the 1970s.', { t: 'champions', from: 1970, to: 1979 }),
  q('champions_80s', 'medium', 'eras', 'driver', 'Name a driver who won the World Championship in the 1980s.', { t: 'champions', from: 1980, to: 1989 }),
  q('champions_2000s', 'easy', 'eras', 'driver', 'Name a World Champion from the 2000s (2000–2009).', { t: 'champions', from: 2000, to: 2009 }),
  q('runner_up_2010s', 'medium', 'champions', 'driver', 'Name a driver who finished runner-up in the championship since 2010.', { t: 'runner_up', from: 2010, to: T }),
  q('runner_up_90s', 'hard', 'eras', 'driver', 'Name a driver who finished runner-up in a 1990s championship.', { t: 'runner_up', from: 1990, to: 1999 }),
  q('constructors_champions', 'easy', 'teams', 'team', 'Name a team that has won the Constructors’ Championship.', { t: 'constructor_champions', to: T }),
  q('constructors_pre_2000', 'hard', 'eras', 'team', 'Name a team that won the Constructors’ title before 1990.', { t: 'constructor_champions', to: 1989 }),

  // ── Records and careers ───────────────────────────────────────────────────────────────────
  q('wins_30', 'easy', 'records', 'driver', 'Name a driver with 30 or more Grand Prix wins.', { t: 'career', stat: 'wins', min: 30, to: T }),
  q('wins_10_20', 'medium', 'records', 'driver', 'Name a driver who won between 10 and 20 Grands Prix in their career.', { t: 'career', stat: 'wins', min: 10, max: 20, to: T }),
  q('wins_1', 'hard', 'records', 'driver', 'Name a driver who won exactly one Grand Prix.', { t: 'career', stat: 'wins', min: 1, max: 1, to: T }),
  q('wins_no_title', 'medium', 'records', 'driver', 'Name a driver with 5 or more wins who never became World Champion.', { t: 'career', stat: 'wins', min: 5, noTitle: true, to: T }),
  q('podiums_100', 'easy', 'records', 'driver', 'Name a driver with 100 or more podium finishes.', { t: 'career', stat: 'podiums', min: 100, to: T }),
  q('podiums_no_win', 'hard', 'records', 'driver', 'Name a driver who scored 5 or more podiums but never won a race.', { t: 'career', stat: 'podiums', min: 5, noWin: true, to: T }),
  q('poles_20', 'medium', 'records', 'driver', 'Name a driver who started from pole 20 or more times.', { t: 'career', stat: 'poles', min: 20, to: T }),
  q('poles_no_win_driver', 'hard', 'records', 'driver', 'Name a driver who started from pole exactly once in their career.', { t: 'career', stat: 'poles', min: 1, max: 1, to: T }),
  q('british_winners_10', 'medium', 'records', 'driver', 'Name a British driver with 10 or more Grand Prix wins.', { t: 'career', stat: 'wins', min: 10, nationality: 'British', to: T }),
  q('german_winners', 'medium', 'nations', 'driver', 'Name a German driver who has won a Grand Prix.', { t: 'nationality_winners', nationality: 'German', to: T }),
  q('finnish_winners', 'medium', 'nations', 'driver', 'Name a Finnish Grand Prix winner.', { t: 'nationality_winners', nationality: 'Finnish', to: T }),
  q('brazilian_winners', 'medium', 'nations', 'driver', 'Name a Brazilian Grand Prix winner.', { t: 'nationality_winners', nationality: 'Brazilian', to: T }),
  q('french_winners', 'hard', 'nations', 'driver', 'Name a French Grand Prix winner.', { t: 'nationality_winners', nationality: 'French', to: T }),
  q('australian_winners', 'medium', 'nations', 'driver', 'Name an Australian Grand Prix winner.', { t: 'nationality_winners', nationality: 'Australian', to: T }),
  q('italian_winners', 'hard', 'nations', 'driver', 'Name an Italian driver who has won a Grand Prix.', { t: 'nationality_winners', nationality: 'Italian', to: T }),
  q('austrian_winners', 'hard', 'nations', 'driver', 'Name an Austrian Grand Prix winner.', { t: 'nationality_winners', nationality: 'Austrian', to: T }),
  q('mexican_winners', 'hard', 'nations', 'driver', 'Name a Mexican Grand Prix winner.', { t: 'nationality_winners', nationality: 'Mexican', to: T }),
  q('swedish_winners', 'hard', 'nations', 'driver', 'Name a Swedish Grand Prix winner.', { t: 'nationality_winners', nationality: 'Swedish', to: T }),
  q('first_win_2020s', 'medium', 'records', 'driver', 'Name a driver who took their first Grand Prix win in 2020 or later.', { t: 'first_win', from: 2020, to: T }),
  q('first_win_2010s', 'hard', 'records', 'driver', 'Name a driver whose first Grand Prix win came in the 2010s.', { t: 'first_win', from: 2010, to: 2019 }),
  q('winning_teams_2010s', 'medium', 'teams', 'team', 'Name a team that won a Grand Prix since 2010.', { t: 'winning_teams', from: 2010, to: T }),
  q('winning_teams_90s', 'hard', 'eras', 'team', 'Name a team that won a race in the 1990s.', { t: 'winning_teams', from: 1990, to: 1999 }),

  // ── This season so far: the Autopilot refreshes these after every race ───────────────────
  q('winners_now', 'easy', 'this season', 'driver', 'Name a driver who has won a race this season.', { t: 'season_winners', season: 'current' }),
  q('podiums_now', 'easy', 'this season', 'driver', 'Name a driver who has finished on the podium this season.', { t: 'season_podiums', season: 'current' }),
  q('poles_now', 'medium', 'this season', 'driver', 'Name a driver who has started a race from pole this season.', { t: 'season_poles', season: 'current' }),
  q('calendar_now', 'easy', 'this season', 'circuit', 'Name a circuit on this season’s F1 calendar.', { t: 'calendar', season: 'current' }),

  // ── Seasons ───────────────────────────────────────────────────────────────────────────────
  q('winners_2025', 'easy', 'seasons', 'driver', 'Name a driver who won a race in 2025.', { t: 'season_winners', season: 2025 }),
  q('podiums_2025', 'easy', 'seasons', 'driver', 'Name a driver who finished on the podium in 2025.', { t: 'season_podiums', season: 2025 }),
  q('poles_2025', 'medium', 'seasons', 'driver', 'Name a driver who started a 2025 race from pole.', { t: 'season_poles', season: 2025 }),
  q('calendar_2025', 'easy', 'circuits', 'circuit', 'Name a circuit on the 2025 F1 calendar.', { t: 'calendar', season: 2025 }),
  q('winners_2024', 'medium', 'seasons', 'driver', 'Name a driver who won a race in 2024.', { t: 'season_winners', season: 2024 }),
  q('podiums_2023', 'medium', 'seasons', 'driver', 'Name a driver who stood on a podium in 2023.', { t: 'season_podiums', season: 2023 }),
  q('winners_2021', 'medium', 'seasons', 'driver', 'Name a race winner from the 2021 season.', { t: 'season_winners', season: 2021 }),
  q('poles_2022', 'hard', 'seasons', 'driver', 'Name a driver who started from pole in 2022.', { t: 'season_poles', season: 2022 }),
  q('winners_2012', 'hard', 'seasons', 'driver', 'Name one of the race winners from 2012 (a record seven different winners in the first seven races).', { t: 'season_winners', season: 2012 }),
  q('podiums_2008', 'hard', 'seasons', 'driver', 'Name a driver who finished on the podium in 2008.', { t: 'season_podiums', season: 2008 }),
  q('winners_2003', 'hard', 'seasons', 'driver', 'Name a race winner from the 2003 season.', { t: 'season_winners', season: 2003 }),
  q('winners_1982', 'hard', 'eras', 'driver', 'Name a race winner from 1982 (eleven different drivers won that year).', { t: 'season_winners', season: 1982 }),
  q('calendar_2010', 'hard', 'circuits', 'circuit', 'Name a circuit that hosted a Grand Prix in 2010.', { t: 'calendar', season: 2010 }),
  q('calendar_2000', 'hard', 'circuits', 'circuit', 'Name a circuit on the 2000 F1 calendar.', { t: 'calendar', season: 2000 }),

  // ── Circuits ──────────────────────────────────────────────────────────────────────────────
  q('monaco_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won the Monaco Grand Prix.', { t: 'gp_winners', circuit: 'monaco', from: 1950, to: T, by: 'driver' }),
  q('monaco_teams', 'hard', 'circuits', 'team', 'Name a team that has won at Monaco.', { t: 'gp_winners', circuit: 'monaco', from: 1950, to: T, by: 'team' }),
  q('monaco_poles', 'hard', 'circuits', 'driver', 'Name a driver who started the Monaco Grand Prix from pole since 2000.', { t: 'gp_poles', circuit: 'monaco', from: 2000, to: T }),
  q('silverstone_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won a Grand Prix at Silverstone.', { t: 'gp_winners', circuit: 'silverstone', from: 1950, to: T, by: 'driver' }),
  q('silverstone_podiums', 'medium', 'circuits', 'driver', 'Name a driver who has finished on the podium at Silverstone since 2010.', { t: 'gp_podiums', circuit: 'silverstone', from: 2010, to: T }),
  q('monza_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at Monza.', { t: 'gp_winners', circuit: 'monza', from: 1950, to: T, by: 'driver' }),
  q('monza_teams', 'hard', 'circuits', 'team', 'Name a team that has won the Italian Grand Prix at Monza.', { t: 'gp_winners', circuit: 'monza', from: 1950, to: T, by: 'team' }),
  q('spa_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at Spa-Francorchamps.', { t: 'gp_winners', circuit: 'spa', from: 1950, to: T, by: 'driver' }),
  q('spa_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole at Spa since 2000.', { t: 'gp_poles', circuit: 'spa', from: 2000, to: T }),
  q('suzuka_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at Suzuka.', { t: 'gp_winners', circuit: 'suzuka', from: 1950, to: T, by: 'driver' }),
  q('suzuka_podiums', 'hard', 'circuits', 'driver', 'Name a driver who has finished on the podium at Suzuka.', { t: 'gp_podiums', circuit: 'suzuka', from: 1950, to: T }),
  q('interlagos_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at Interlagos.', { t: 'gp_winners', circuit: 'interlagos', from: 1950, to: T, by: 'driver' }),
  q('montreal_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won the Canadian Grand Prix in Montreal.', { t: 'gp_winners', circuit: 'villeneuve', from: 1950, to: T, by: 'driver' }),
  q('hungaroring_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at the Hungaroring.', { t: 'gp_winners', circuit: 'hungaroring', from: 1950, to: T, by: 'driver' }),
  q('hungaroring_podiums', 'hard', 'circuits', 'driver', 'Name a driver who has finished on the podium in Hungary since 2010.', { t: 'gp_podiums', circuit: 'hungaroring', from: 2010, to: T }),
  q('barcelona_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won in Barcelona.', { t: 'gp_winners', circuit: 'catalunya', from: 1950, to: T, by: 'driver' }),
  q('melbourne_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won the Australian Grand Prix in Melbourne.', { t: 'gp_winners', circuit: 'albert_park', from: 1950, to: T, by: 'driver' }),
  q('bahrain_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won in Bahrain.', { t: 'gp_winners', circuit: 'bahrain', from: 1950, to: T, by: 'driver' }),
  q('singapore_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won the Singapore Grand Prix.', { t: 'gp_winners', circuit: 'marina_bay', from: 1950, to: T, by: 'driver' }),
  q('singapore_podiums', 'hard', 'circuits', 'driver', 'Name a driver who has finished on the podium in Singapore.', { t: 'gp_podiums', circuit: 'marina_bay', from: 1950, to: T }),
  q('austin_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at the Circuit of the Americas.', { t: 'gp_winners', circuit: 'americas', from: 1950, to: T, by: 'driver' }),
  q('austria_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at the Red Bull Ring.', { t: 'gp_winners', circuit: 'red_bull_ring', from: 1950, to: T, by: 'driver' }),
  q('baku_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won in Baku.', { t: 'gp_winners', circuit: 'baku', from: 1950, to: T, by: 'driver' }),
  q('abu_dhabi_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won at Yas Marina.', { t: 'gp_winners', circuit: 'yas_marina', from: 1950, to: T, by: 'driver' }),
  q('abu_dhabi_poles', 'hard', 'circuits', 'driver', 'Name a driver who started from pole in Abu Dhabi.', { t: 'gp_poles', circuit: 'yas_marina', from: 1950, to: T }),
  q('shanghai_winners', 'medium', 'circuits', 'driver', 'Name a driver who has won the Chinese Grand Prix.', { t: 'gp_winners', circuit: 'shanghai', from: 1950, to: T, by: 'driver' }),
  q('imola_winners', 'hard', 'circuits', 'driver', 'Name a driver who has won at Imola.', { t: 'gp_winners', circuit: 'imola', from: 1950, to: T, by: 'driver' }),
  q('hockenheim_winners', 'hard', 'circuits', 'driver', 'Name a driver who has won at Hockenheim.', { t: 'gp_winners', circuit: 'hockenheimring', from: 1950, to: T, by: 'driver' }),
  q('nurburgring_winners', 'hard', 'circuits', 'driver', 'Name a driver who has won a Grand Prix at the Nürburgring.', { t: 'gp_winners', circuit: 'nurburgring', from: 1950, to: T, by: 'driver' }),
  q('sepang_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the Malaysian Grand Prix at Sepang.', { t: 'gp_winners', circuit: 'sepang', from: 1950, to: T, by: 'driver' }),
  q('istanbul_winners', 'hard', 'circuits', 'driver', 'Name a driver who won at Istanbul Park.', { t: 'gp_winners', circuit: 'istanbul', from: 1950, to: T, by: 'driver' }),
  q('zandvoort_winners', 'hard', 'circuits', 'driver', 'Name a driver who has won at Zandvoort.', { t: 'gp_winners', circuit: 'zandvoort', from: 1950, to: T, by: 'driver' }),
  q('magny_cours_winners', 'hard', 'circuits', 'driver', 'Name a driver who won the French Grand Prix at Magny-Cours.', { t: 'gp_winners', circuit: 'magny_cours', from: 1950, to: T, by: 'driver' }),

  // ── Teams ─────────────────────────────────────────────────────────────────────────────────
  q('ferrari_winners_2000s', 'medium', 'teams', 'driver', 'Name a driver who won a race for Ferrari since 2000.', { t: 'team_race_winners', team: 'ferrari', from: 2000, to: T }),
  q('mclaren_winners', 'medium', 'teams', 'driver', 'Name a driver who won a race for McLaren.', { t: 'team_race_winners', team: 'mclaren', to: T }),
  q('williams_winners', 'hard', 'teams', 'driver', 'Name a driver who won a race for Williams.', { t: 'team_race_winners', team: 'williams', to: T }),
  q('mercedes_winners', 'easy', 'teams', 'driver', 'Name a driver who won a race for Mercedes.', { t: 'team_race_winners', team: 'mercedes', to: T }),
  q('red_bull_winners', 'easy', 'teams', 'driver', 'Name a driver who won a race for Red Bull.', { t: 'team_race_winners', team: 'red_bull', to: T }),
  q('renault_winners', 'hard', 'teams', 'driver', 'Name a driver who won a race for Renault.', { t: 'team_race_winners', team: 'renault', to: T }),
  q('lotus_winners', 'medium', 'teams', 'driver', 'Name a driver who won a Grand Prix driving a Lotus.', { t: 'team_race_winners', team: ['team_lotus', 'lotus', 'lotus_f1'], to: T }),
  q('benetton_winners', 'hard', 'teams', 'driver', 'Name a driver who won a race for Benetton.', { t: 'team_race_winners', team: 'benetton', to: T }),
  q('brabham_winners', 'hard', 'teams', 'driver', 'Name a driver who won a Grand Prix driving a Brabham.', { t: 'team_race_winners', team: 'brabham', to: T }),
  q('cooper_winners', 'hard', 'eras', 'driver', 'Name a driver who won a Grand Prix driving a Cooper.', { t: 'team_race_winners', team: 'cooper', to: T }),
  q('brm_winners', 'hard', 'eras', 'driver', 'Name a driver who won a Grand Prix for BRM.', { t: 'team_race_winners', team: 'brm', to: T }),
  q('aston_podiums', 'medium', 'teams', 'driver', 'Name a driver who scored a podium for Aston Martin.', { t: 'team_podiums', team: 'aston_martin', to: T }),
  q('force_india_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Force India.', { t: 'team_podiums', team: 'force_india', to: T }),
  q('sauber_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Sauber (including as BMW Sauber).', { t: 'team_podiums', team: ['sauber', 'bmw_sauber'], to: T }),
  q('toro_rosso_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Toro Rosso.', { t: 'team_podiums', team: 'toro_rosso', to: T }),
  q('jordan_podiums', 'hard', 'teams', 'driver', 'Name a driver who scored a podium for Jordan.', { t: 'team_podiums', team: 'jordan', to: T }),
  q('williams_podiums_hybrid', 'medium', 'teams', 'driver', 'Name a driver who scored a podium for Williams since 2014.', { t: 'team_podiums', team: 'williams', from: 2014, to: T }),
  q('red_bull_drivers', 'medium', 'teams', 'driver', 'Name a driver who has raced for Red Bull Racing.', { t: 'team_drivers', team: 'red_bull', from: 2005, to: T }),
  q('mercedes_drivers', 'medium', 'teams', 'driver', 'Name a driver who raced for Mercedes since 2010.', { t: 'team_drivers', team: 'mercedes', from: 2010, to: T }),
  q('ferrari_drivers_2000s', 'medium', 'teams', 'driver', 'Name a driver who raced for Ferrari since 2000.', { t: 'team_drivers', team: 'ferrari', from: 2000, to: T }),
  q('mclaren_drivers_2010s', 'medium', 'teams', 'driver', 'Name a driver who raced for McLaren since 2010.', { t: 'team_drivers', team: 'mclaren', from: 2010, to: T }),
  q('haas_drivers', 'hard', 'teams', 'driver', 'Name a driver who has raced for Haas.', { t: 'team_drivers', team: 'haas', from: 2016, to: T }),
  q('alpine_drivers', 'medium', 'teams', 'driver', 'Name a driver who has raced for Alpine.', { t: 'team_drivers', team: 'alpine', from: 2021, to: T }),
  q('aston_drivers', 'medium', 'teams', 'driver', 'Name a driver who has raced for Aston Martin (since 2021).', { t: 'team_drivers', team: 'aston_martin', from: 2021, to: T }),
  q('williams_drivers_hybrid', 'hard', 'teams', 'driver', 'Name a driver who raced for Williams since 2014.', { t: 'team_drivers', team: 'williams', from: 2014, to: T }),
  q('toro_rosso_drivers', 'hard', 'teams', 'driver', 'Name a driver who raced for Toro Rosso (2006–2019).', { t: 'team_drivers', team: 'toro_rosso', from: 2006, to: 2019 }),

  // ── Drivers' careers ──────────────────────────────────────────────────────────────────────
  q('alonso_teams', 'easy', 'drivers', 'team', 'Name a team Fernando Alonso has raced for.', { t: 'driver_teams', driver: 'alonso', to: T }),
  q('hamilton_teams', 'easy', 'drivers', 'team', 'Name a team Lewis Hamilton has raced for.', { t: 'driver_teams', driver: 'hamilton', to: T }),
  q('raikkonen_teams', 'medium', 'drivers', 'team', 'Name a team Kimi Räikkönen raced for.', { t: 'driver_teams', driver: 'raikkonen', to: T }),
  q('vettel_teams', 'medium', 'drivers', 'team', 'Name a team Sebastian Vettel raced for.', { t: 'driver_teams', driver: 'vettel', to: T }),
  q('perez_teams', 'medium', 'drivers', 'team', 'Name a team Sergio Pérez has raced for.', { t: 'driver_teams', driver: 'perez', to: T }),
  q('hulkenberg_teams', 'hard', 'drivers', 'team', 'Name a team Nico Hülkenberg has raced for.', { t: 'driver_teams', driver: 'hulkenberg', to: T }),
  q('ricciardo_teams', 'medium', 'drivers', 'team', 'Name a team Daniel Ricciardo raced for.', { t: 'driver_teams', driver: 'ricciardo', to: T }),
  q('sainz_teams', 'medium', 'drivers', 'team', 'Name a team Carlos Sainz has raced for.', { t: 'driver_teams', driver: 'sainz', to: T }),
  q('button_teams', 'hard', 'drivers', 'team', 'Name a team Jenson Button raced for.', { t: 'driver_teams', driver: 'button', to: T }),
  q('schumacher_teams', 'medium', 'drivers', 'team', 'Name a team Michael Schumacher raced for.', { t: 'driver_teams', driver: 'michael_schumacher', to: T }),
  q('hamilton_teammates', 'medium', 'teammates', 'driver', 'Name a driver who has been Lewis Hamilton’s teammate.', { t: 'teammates', driver: 'hamilton', to: T }),
  q('alonso_teammates', 'hard', 'teammates', 'driver', 'Name a driver who has been Fernando Alonso’s teammate.', { t: 'teammates', driver: 'alonso', to: T }),
  q('verstappen_teammates', 'medium', 'teammates', 'driver', 'Name a driver who has been Max Verstappen’s teammate.', { t: 'teammates', driver: 'max_verstappen', to: T }),
  q('vettel_teammates', 'hard', 'teammates', 'driver', 'Name a driver who was Sebastian Vettel’s teammate.', { t: 'teammates', driver: 'vettel', to: T }),
  q('leclerc_teammates', 'medium', 'teammates', 'driver', 'Name a driver who has been Charles Leclerc’s teammate.', { t: 'teammates', driver: 'leclerc', to: T }),
  q('norris_teammates', 'easy', 'teammates', 'driver', 'Name a driver who has been Lando Norris’s teammate.', { t: 'teammates', driver: 'norris', to: T }),
  q('russell_teammates', 'medium', 'teammates', 'driver', 'Name a driver who has been George Russell’s teammate.', { t: 'teammates', driver: 'russell', to: T }),
  q('schumacher_teammates', 'hard', 'teammates', 'driver', 'Name a driver who was Michael Schumacher’s teammate.', { t: 'teammates', driver: 'michael_schumacher', to: T }),
  q('ferrari_and_mclaren', 'hard', 'drivers', 'driver', 'Name a driver who has raced for both Ferrari and McLaren.', { t: 'both_teams', teams: ['ferrari', 'mclaren'] }),
  q('red_bull_and_toro_rosso', 'medium', 'drivers', 'driver', 'Name a driver who raced for both Red Bull and Toro Rosso.', { t: 'both_teams', teams: ['red_bull', 'toro_rosso'] }),
  q('williams_and_mercedes', 'hard', 'drivers', 'driver', 'Name a driver who has raced for both Williams and Mercedes.', { t: 'both_teams', teams: ['williams', 'mercedes'] }),
  q('renault_and_ferrari', 'hard', 'drivers', 'driver', 'Name a driver who has raced for both Renault and Ferrari.', { t: 'both_teams', teams: ['renault', 'ferrari'] }),
];
