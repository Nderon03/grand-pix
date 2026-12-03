/**
 * OUTSIDE LINE question bank. The questions are rules in specs.ts; every answer is worked out from
 * the history database by scripts/build-bank.ts (facts to the end of the last complete season).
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

/** Hand-made starting entities (names, nicknames, fame); the builder adds the rest. */
export const BASE_ENTITIES: Entity[] = [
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

// The questions are rules (specs.ts); scripts/build-bank.ts works out every answer from the history
// database and writes bank.generated.ts, which is what the game uses.
export { ENTITIES, QUESTIONS } from './bank.generated';
