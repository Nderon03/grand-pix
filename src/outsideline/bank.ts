/**
 * OUTSIDE LINE question bank: every accepted answer, by hand, from the record books.
 * Facts are fixed "to the end of 2024" so they never go stale mid-season.
 * Each answer is an entity id (driver, team or circuit) defined below. `fame` (1–10) is a guess of
 * how obvious an answer is, used only until enough players have answered on the day.
 *
 * scripts/outside-line-sql.ts turns this file into supabase/outside_line_bank.sql.
 */
import type { BankQuestion, Entity } from '@game/bankTypes.ts';
export type { BankQuestion, Check, Entity, EntityKind } from '@game/bankTypes.ts';

const d = (id: string, name: string, fame = 3, aliases: string[] = []): Entity => ({ id, kind: 'driver', name, fame, aliases });
const t = (id: string, name: string, fame = 3, aliases: string[] = []): Entity => ({ id, kind: 'team', name, fame, aliases });
const CIRCUIT_IDS: Record<string, string> = {"bahrain": "bahrain", "jeddah": "jeddah", "albert_park": "albert_park", "suzuka": "suzuka", "shanghai": "shanghai", "miami": "miami", "imola": "imola", "monaco": "monaco", "montreal": "villeneuve", "barcelona": "catalunya", "red_bull_ring": "red_bull_ring", "silverstone": "silverstone", "hungaroring": "hungaroring", "spa": "spa", "zandvoort": "zandvoort", "monza": "monza", "baku": "baku", "marina_bay": "marina_bay", "cota": "americas", "mexico_city": "rodriguez", "interlagos": "interlagos", "las_vegas": "vegas", "lusail": "losail", "yas_marina": "yas_marina"};
const k = (id: string, name: string, fame = 3, aliases: string[] = []): Entity => ({ id, kind: 'circuit', name, fame, aliases, jolpica: CIRCUIT_IDS[id] });

export const ENTITIES: Entity[] = [
  // ── drivers ──
  d('farina', 'Nino Farina', 2, ['giuseppe farina']), d('fangio', 'Juan Manuel Fangio', 6, ['juan fangio']), d('ascari', 'Alberto Ascari', 4),
  d('hawthorn', 'Mike Hawthorn', 2), d('brabham', 'Jack Brabham', 4), d('phil_hill', 'Phil Hill', 2), d('graham_hill', 'Graham Hill', 4),
  d('clark', 'Jim Clark', 5), d('surtees', 'John Surtees', 3), d('hulme', 'Denny Hulme', 2), d('stewart', 'Jackie Stewart', 5),
  d('rindt', 'Jochen Rindt', 2), d('fittipaldi', 'Emerson Fittipaldi', 3), d('lauda', 'Niki Lauda', 7), d('hunt', 'James Hunt', 5),
  d('andretti', 'Mario Andretti', 4), d('scheckter', 'Jody Scheckter', 2), d('jones', 'Alan Jones', 2), d('piquet', 'Nelson Piquet', 4),
  d('keke_rosberg', 'Keke Rosberg', 3), d('prost', 'Alain Prost', 7), d('senna', 'Ayrton Senna', 9), d('mansell', 'Nigel Mansell', 5),
  d('michael_schumacher', 'Michael Schumacher', 10, ['schumacher', 'schumi', 'michael schumacher']), d('damon_hill', 'Damon Hill', 4),
  d('jacques_villeneuve', 'Jacques Villeneuve', 3), d('hakkinen', 'Mika Häkkinen', 5), d('alonso', 'Fernando Alonso', 8),
  d('raikkonen', 'Kimi Räikkönen', 7, ['kimi']), d('hamilton', 'Lewis Hamilton', 10), d('button', 'Jenson Button', 5),
  d('vettel', 'Sebastian Vettel', 8, ['seb vettel']), d('nico_rosberg', 'Nico Rosberg', 5), d('verstappen', 'Max Verstappen', 10),
  d('gilles_villeneuve', 'Gilles Villeneuve', 3), d('pace', 'Carlos Pace', 1, ['jose carlos pace']), d('barrichello', 'Rubens Barrichello', 4),
  d('massa', 'Felipe Massa', 4), d('kovalainen', 'Heikki Kovalainen', 2), d('bottas', 'Valtteri Bottas', 5), d('webber', 'Mark Webber', 4),
  d('ricciardo', 'Daniel Ricciardo', 5), d('piastri', 'Oscar Piastri', 4), d('perez', 'Sergio Pérez', 5, ['checo']),
  d('russell', 'George Russell', 5), d('sainz', 'Carlos Sainz', 5), d('leclerc', 'Charles Leclerc', 6), d('norris', 'Lando Norris', 6),
  d('ocon', 'Esteban Ocon', 3), d('antonelli', 'Kimi Antonelli', 5, ['andrea kimi antonelli']), d('maldonado', 'Pastor Maldonado', 2), d('coulthard', 'David Coulthard', 4), d('montoya', 'Juan Pablo Montoya', 4),
  d('trulli', 'Jarno Trulli', 2),
  // ── teams ──
  t('ferrari', 'Ferrari', 10, ['scuderia ferrari']), t('mclaren', 'McLaren', 8), t('williams', 'Williams', 6), t('mercedes', 'Mercedes', 8, ['merc']),
  t('red_bull', 'Red Bull Racing', 8, ['red bull', 'rbr']), t('renault', 'Renault', 4), t('brawn', 'Brawn GP', 3, ['brawn']), t('lotus', 'Lotus', 4, ['team lotus']),
  t('vanwall', 'Vanwall', 1), t('cooper', 'Cooper', 2), t('brm', 'BRM', 2), t('brabham_team', 'Brabham (team)', 2, ['brabham team', 'brabham']),
  t('matra', 'Matra', 1), t('tyrrell', 'Tyrrell', 2), t('benetton', 'Benetton', 3), t('minardi', 'Minardi', 2), t('alpine', 'Alpine', 3),
  t('aston_martin', 'Aston Martin', 4), t('bmw_sauber', 'BMW Sauber', 2), t('toro_rosso', 'Toro Rosso', 3),
  // ── circuits (the 2024 calendar) ──
  k('bahrain', 'Bahrain International Circuit', 5, ['bahrain', 'sakhir']), k('jeddah', 'Jeddah Corniche Circuit', 4, ['jeddah', 'saudi arabia']),
  k('albert_park', 'Albert Park', 6, ['melbourne', 'australia']), k('suzuka', 'Suzuka', 7, ['japan']), k('shanghai', 'Shanghai International Circuit', 4, ['shanghai', 'china']),
  k('miami', 'Miami International Autodrome', 4, ['miami']), k('imola', 'Imola', 5, ['autodromo enzo e dino ferrari']), k('monaco', 'Monaco', 10, ['monte carlo']),
  k('montreal', 'Circuit Gilles Villeneuve', 5, ['montreal', 'canada']), k('barcelona', 'Circuit de Barcelona-Catalunya', 5, ['barcelona', 'catalunya', 'spain']),
  k('red_bull_ring', 'Red Bull Ring', 4, ['spielberg', 'austria']), k('silverstone', 'Silverstone', 9, ['great britain']), k('hungaroring', 'Hungaroring', 4, ['hungary', 'budapest']),
  k('spa', 'Spa-Francorchamps', 8, ['spa', 'belgium']), k('zandvoort', 'Zandvoort', 5, ['netherlands']), k('monza', 'Monza', 9, ['italy']),
  k('baku', 'Baku City Circuit', 4, ['baku', 'azerbaijan']), k('marina_bay', 'Marina Bay', 5, ['singapore']), k('cota', 'Circuit of the Americas', 5, ['cota', 'austin']),
  k('mexico_city', 'Autódromo Hermanos Rodríguez', 4, ['mexico city', 'mexico']), k('interlagos', 'Interlagos', 6, ['sao paulo', 'brazil']),
  k('las_vegas', 'Las Vegas Strip Circuit', 4, ['las vegas', 'vegas']), k('lusail', 'Lusail International Circuit', 3, ['lusail', 'qatar']),
  k('yas_marina', 'Yas Marina', 5, ['abu dhabi', 'yas marina circuit']),
];

// Every Drivers' Champion to 2025 (Norris, 2025, is the 35th). Antonelli clinched 2026 in Mexico City
// with rounds to spare: accepted now, listed as `pending` until the season's results are final.
const CHAMPIONS = ['farina', 'fangio', 'ascari', 'hawthorn', 'brabham', 'phil_hill', 'graham_hill', 'clark', 'surtees', 'hulme', 'stewart', 'rindt', 'fittipaldi', 'lauda', 'hunt', 'andretti', 'scheckter', 'jones', 'piquet', 'keke_rosberg', 'prost', 'senna', 'mansell', 'michael_schumacher', 'damon_hill', 'jacques_villeneuve', 'hakkinen', 'alonso', 'raikkonen', 'hamilton', 'button', 'vettel', 'nico_rosberg', 'verstappen', 'norris', 'antonelli'];

export const QUESTIONS: BankQuestion[] = [
  // easy
  { key: 'champions', difficulty: 'easy', category: 'champions', kind: 'driver', prompt: 'Name a Formula 1 World Drivers’ Champion.', answers: CHAMPIONS, pending: ['antonelli'], check: { t: 'champions' } },
  { key: 'constructors_champions', difficulty: 'easy', category: 'teams', kind: 'team', prompt: 'Name a team that has won the Constructors’ Championship.', answers: ['vanwall', 'ferrari', 'cooper', 'brm', 'lotus', 'brabham_team', 'matra', 'tyrrell', 'mclaren', 'williams', 'benetton', 'renault', 'brawn', 'red_bull', 'mercedes'], check: { t: 'constructor_champions' } },
  { key: 'calendar_2024', difficulty: 'easy', category: 'circuits', kind: 'circuit', prompt: 'Name a circuit that held a Grand Prix in 2024.', answers: ['bahrain', 'jeddah', 'albert_park', 'suzuka', 'shanghai', 'miami', 'imola', 'monaco', 'montreal', 'barcelona', 'red_bull_ring', 'silverstone', 'hungaroring', 'spa', 'zandvoort', 'monza', 'baku', 'marina_bay', 'cota', 'mexico_city', 'interlagos', 'las_vegas', 'lusail', 'yas_marina'], check: { t: 'calendar', season: 2024 } },
  { key: 'winners_2024', difficulty: 'easy', category: 'seasons', kind: 'driver', prompt: 'Name a driver who won a Grand Prix in 2024.', answers: ['verstappen', 'sainz', 'norris', 'leclerc', 'hamilton', 'russell', 'piastri'], check: { t: 'season_winners', season: 2024 } },
  { key: 'british_champions', difficulty: 'easy', category: 'nations', kind: 'driver', prompt: 'Name a British World Drivers’ Champion.', answers: ['hawthorn', 'graham_hill', 'clark', 'surtees', 'stewart', 'hunt', 'mansell', 'damon_hill', 'hamilton', 'button', 'norris'], check: { t: 'champions', nationality: 'British' } },
  // medium
  { key: 'four_titles', difficulty: 'medium', category: 'champions', kind: 'driver', prompt: 'Name a driver with four or more Drivers’ titles.', answers: ['fangio', 'prost', 'michael_schumacher', 'vettel', 'hamilton', 'verstappen'], check: { t: 'champions', minTitles: 4 } },
  { key: 'ferrari_champions', difficulty: 'medium', category: 'teams', kind: 'driver', prompt: 'Name a driver who won the Drivers’ title with Ferrari.', answers: ['ascari', 'fangio', 'hawthorn', 'phil_hill', 'surtees', 'lauda', 'scheckter', 'michael_schumacher', 'raikkonen'], check: { t: 'champions', team: 'ferrari' } },
  { key: 'mclaren_champions', difficulty: 'medium', category: 'teams', kind: 'driver', prompt: 'Name a driver who won the Drivers’ title with McLaren.', answers: ['fittipaldi', 'hunt', 'lauda', 'prost', 'senna', 'hakkinen', 'hamilton', 'norris'], check: { t: 'champions', team: 'mclaren' } },
  { key: 'williams_champions', difficulty: 'medium', category: 'teams', kind: 'driver', prompt: 'Name a driver who won the Drivers’ title with Williams.', answers: ['jones', 'keke_rosberg', 'piquet', 'mansell', 'prost', 'damon_hill', 'jacques_villeneuve'], check: { t: 'champions', team: 'williams' } },
  { key: 'monaco_since_2000', difficulty: 'medium', category: 'races', kind: 'driver', prompt: 'Name a driver who won the Monaco Grand Prix between 2000 and 2024.', answers: ['coulthard', 'michael_schumacher', 'montoya', 'trulli', 'raikkonen', 'alonso', 'hamilton', 'button', 'webber', 'vettel', 'nico_rosberg', 'ricciardo', 'verstappen', 'perez', 'leclerc'], check: { t: 'gp_winners', circuit: 'monaco', from: 2000, to: 2024, by: 'driver' } },
  { key: 'winners_2012', difficulty: 'medium', category: 'seasons', kind: 'driver', prompt: 'Name a driver who won a Grand Prix in 2012.', answers: ['button', 'alonso', 'nico_rosberg', 'vettel', 'maldonado', 'webber', 'hamilton', 'raikkonen'], check: { t: 'season_winners', season: 2012 } },
  { key: 'winners_2021', difficulty: 'medium', category: 'seasons', kind: 'driver', prompt: 'Name a driver who won a Grand Prix in 2021.', answers: ['hamilton', 'verstappen', 'perez', 'ocon', 'ricciardo', 'bottas'], check: { t: 'season_winners', season: 2021 } },
  { key: 'mercedes_winners', difficulty: 'medium', category: 'teams', kind: 'driver', prompt: 'Name a driver who won a race for Mercedes between 2014 and 2024.', answers: ['hamilton', 'nico_rosberg', 'bottas', 'russell'], check: { t: 'team_race_winners', team: 'mercedes', from: 2014, to: 2024 } },
  { key: 'constructors_since_2000', difficulty: 'medium', category: 'teams', kind: 'team', prompt: 'Name a team that won the Constructors’ Championship between 2000 and 2024.', answers: ['ferrari', 'renault', 'brawn', 'red_bull', 'mercedes', 'mclaren'], check: { t: 'constructor_champions', from: 2000, to: 2024 } },
  { key: 'monaco_teams', difficulty: 'medium', category: 'races', kind: 'team', prompt: 'Name a team that won the Monaco Grand Prix between 2000 and 2024.', answers: ['mclaren', 'ferrari', 'williams', 'renault', 'brawn', 'red_bull', 'mercedes'], check: { t: 'gp_winners', circuit: 'monaco', from: 2000, to: 2024, by: 'team' } },
  // hard
  { key: 'finnish_winners', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name a Finnish driver who has won a Grand Prix (to 2024).', answers: ['keke_rosberg', 'hakkinen', 'raikkonen', 'kovalainen', 'bottas'], check: { t: 'nationality_winners', nationality: 'Finnish', to: 2024 } },
  { key: 'red_bull_winners', difficulty: 'hard', category: 'teams', kind: 'driver', prompt: 'Name a driver who won a race for Red Bull Racing (to 2024).', answers: ['vettel', 'webber', 'ricciardo', 'verstappen', 'perez'], check: { t: 'team_race_winners', team: 'red_bull', to: 2024 } },
  { key: 'australian_winners', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name an Australian driver who has won a Grand Prix (to 2024).', answers: ['brabham', 'jones', 'webber', 'ricciardo', 'piastri'], check: { t: 'nationality_winners', nationality: 'Australian', to: 2024 } },
  { key: 'brazilian_winners', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name a Brazilian driver who has won a Grand Prix (to 2024).', answers: ['fittipaldi', 'pace', 'piquet', 'senna', 'barrichello', 'massa'], check: { t: 'nationality_winners', nationality: 'Brazilian', to: 2024 } },
  { key: 'alonso_teams', difficulty: 'hard', category: 'careers', kind: 'team', prompt: 'Name a team Fernando Alonso has raced for in F1 (to 2024).', answers: ['minardi', 'renault', 'mclaren', 'ferrari', 'alpine', 'aston_martin'], check: { t: 'driver_teams', driver: 'alonso', to: 2024 } },
  { key: 'vettel_teams', difficulty: 'hard', category: 'careers', kind: 'team', prompt: 'Name a team Sebastian Vettel raced for in F1.', answers: ['bmw_sauber', 'toro_rosso', 'red_bull', 'ferrari', 'aston_martin'], check: { t: 'driver_teams', driver: 'vettel' } },
  { key: 'spa_since_2000', difficulty: 'hard', category: 'races', kind: 'driver', prompt: 'Name a driver who won the Belgian Grand Prix between 2000 and 2024.', answers: ['hakkinen', 'michael_schumacher', 'raikkonen', 'massa', 'hamilton', 'vettel', 'button', 'ricciardo', 'nico_rosberg', 'leclerc', 'verstappen'], check: { t: 'gp_winners', circuit: 'spa', from: 2000, to: 2024, by: 'driver' } },
  { key: 'silverstone_since_2000', difficulty: 'hard', category: 'races', kind: 'driver', prompt: 'Name a driver who won the British Grand Prix between 2000 and 2024.', answers: ['coulthard', 'hakkinen', 'michael_schumacher', 'barrichello', 'montoya', 'alonso', 'raikkonen', 'hamilton', 'vettel', 'webber', 'nico_rosberg', 'sainz', 'verstappen'], check: { t: 'gp_winners', circuit: 'silverstone', from: 2000, to: 2024, by: 'driver' } },
  { key: 'german_champions', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name a German World Drivers’ Champion.', answers: ['michael_schumacher', 'vettel', 'nico_rosberg'], check: { t: 'champions', nationality: 'German' } },
  { key: 'american_champions', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name an American World Drivers’ Champion.', answers: ['phil_hill', 'andretti'], check: { t: 'champions', nationality: 'American' } },
  { key: 'spanish_winners', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name a Spanish driver who has won a Grand Prix (to 2024).', answers: ['alonso', 'sainz'], check: { t: 'nationality_winners', nationality: 'Spanish', to: 2024 } },
  { key: 'canadian_winners', difficulty: 'hard', category: 'nations', kind: 'driver', prompt: 'Name a Canadian driver who has won a Grand Prix (to 2024).', answers: ['gilles_villeneuve', 'jacques_villeneuve'], check: { t: 'nationality_winners', nationality: 'Canadian', to: 2024 } },
];
