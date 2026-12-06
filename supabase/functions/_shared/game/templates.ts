/**
 * Building a Weekend Card from what's known before the weekend: the entry list, whether it's a
 * sprint weekend, and which drivers the "watch" questions are about (chosen by the Autopilot from
 * recent form). Points and Push Lap penalties are set here, per option.
 */
import { PUSH_MIN_PENALTY, type Driver, type OptionDef, type QuestionDef, type Section, type Team } from './types.ts';

export interface WeekendDef {
  name: string;
  sprint: boolean;
  drivers: Driver[];
  teams: Team[];
  /** teammate battles to ask about, as [driverId, driverId] (2–3 per section) */
  teammateBattles: [string, string][];
  /** drivers near the Q3 cut-off (fallback for stageWatch) */
  q3Watch: string[];
  /** the one "Will X reach Q2/Q3?" question: a driver on that knockout bubble */
  stageWatch?: { id: string; stage: 'q2' | 'q3' };
  /** 4–5 drivers who could be caught out in Q1 */
  q1Watch: string[];
  /** drivers near the points: "Top-10 finish for X?" (1–2) */
  topTenWatch: string[];
  /** race-day forecast: chance of rain during the race (0–1), if known */
  rainChance?: number | null;
}

/** The lap the live call is about. */
export const LIVE_LAP = 25;

const pen = (n: number) => Math.max(PUSH_MIN_PENALTY, n);

/** Driver options in alphabetical order, so the list never hints at the "obvious" pick. */
function driverOptions(drivers: Driver[], points: number, extra: OptionDef[] = []): OptionDef[] {
  return [
    ...[...drivers].sort((a, b) => a.name.localeCompare(b.name)).map((d) => ({ key: d.id, label: d.name, points, pushPenalty: pen(0) })),
    ...extra,
  ];
}

/**
 * Yes/No with a rough chance of "Yes". The likely answer is worth less and costs more as a wrong
 * Push Lap; the unlikely one is worth more and costs little. (Bold Call adds the group's view on top.)
 */
export function yesNo(base: number, pYes: number): OptionDef[] {
  const opt = (key: 'yes' | 'no', label: string, p: number): OptionDef => ({
    key,
    label,
    points: Math.round(base * Math.min(2, Math.max(0.5, 0.5 / p))),
    pushPenalty: pen(Math.round(5 + 40 * Math.max(0, p - 0.5))),
  });
  return [opt('yes', 'Yes', pYes), opt('no', 'No', 1 - pYes)];
}

function band(key: string, label: string, points: number, pushPenalty = 0): OptionDef {
  return { key, label, points, pushPenalty: pen(pushPenalty) };
}

const nameOf = (w: WeekendDef, id: string) => w.drivers.find((d) => d.id === id)?.name ?? id;

function q(def: Omit<QuestionDef, 'pushable' | 'adminConfirmOnly' | 'minSources'> & Partial<QuestionDef>): QuestionDef {
  return { pushable: true, adminConfirmOnly: false, minSources: 2, ...def };
}

function qualifyingSection(w: WeekendDef, section: Section): QuestionDef[] {
  // four questions: pole, the gap behind it, one driver on a knockout bubble, one teammate battle
  const sprint = section === 'sprint_qualifying';
  const s = sprint ? 'sq' : 'q';
  const out: QuestionDef[] = [
    q({ key: `${s}_pole`, section, kind: 'pole', prompt: `${sprint ? 'Sprint pole' : 'Pole'}: who takes it?`, options: driverOptions(w.drivers, 15) }),
    q({
      key: `${s}_gap`, section, kind: 'pole_gap', prompt: 'Gap from pole to P2?',
      options: [band('lt100', 'Under 0.1s', 15, 15), band('100_250', '0.1s – 0.25s', 15, 10), band('gt250', 'Over 0.25s', 25)],
    }),
  ];
  const watch = w.stageWatch ?? (w.q3Watch[0] ? { id: w.q3Watch[0], stage: 'q3' as const } : null);
  if (watch) {
    const part = sprint ? `S${watch.stage.toUpperCase()}` : watch.stage.toUpperCase();
    out.push(q({
      key: `${s}_${watch.stage}_${watch.id}`, section, kind: watch.stage === 'q3' ? 'reaches_q3' : 'reaches_q2',
      prompt: `Will ${nameOf(w, watch.id)} reach ${part}?`, options: yesNo(10, 0.5), about: [watch.id],
    }));
  }
  const pair = w.teammateBattles[0];
  if (pair) out.push(teammates(w, section, `${s}_tm_${pair[0]}_${pair[1]}`, pair, 'teammate_quali', 'Teammates: who qualifies ahead?'));
  return out;
}

function teammates(w: WeekendDef, section: Section, key: string, pair: [string, string], kind: 'teammate_quali' | 'teammate_race', prompt: string): QuestionDef {
  return q({ key, section, kind, prompt, options: pair.map((id) => ({ key: id, label: nameOf(w, id), points: 10, pushPenalty: pen(0) })), about: pair });
}

function raceSection(w: WeekendDef, section: Section): QuestionDef[] {
  // the race: ten questions (the Sprint: the first five that fit a short race)
  const sprint = section === 'sprint';
  const s = sprint ? 'sr' : 'r';
  const pair = w.teammateBattles[1] ?? w.teammateBattles[0];
  const top10 = w.topTenWatch[0];
  const podium = q({
    key: `${s}_podium`, section, kind: 'podium', prompt: sprint ? 'Sprint podium: winner, P2, P3' : 'Podium: winner, P2, P3',
    options: driverOptions(w.drivers, 10), picks: 3, ordered: true, orderBonus: 30, slotBonus: 10, multiCorrect: true, pushable: false,
  });
  const neutral = q({
    key: `${s}_sc`, section, kind: 'neutralisation', prompt: 'Safety car or virtual safety car?', minSources: 1,
    options: [band('none', 'Neither', 20, 0), band('vsc', 'VSC only', 25), band('sc', 'Safety car only', 15, 5), band('both', 'Both', 15, 5)],
  });
  // priced from the forecast when there is one (the race only; sprints keep the usual odds)
  const rain = !sprint && w.rainChance != null ? w.rainChance : null;
  const wet = q({
    key: `${s}_wet`, section, kind: 'wet_tyres', minSources: 1,
    prompt: rain != null ? `Will inters or wets be used? (Forecast: ${Math.round(rain * 100)}% chance of rain)` : 'Will inters or wets be used?',
    options: yesNo(15, rain != null ? Math.min(0.85, Math.max(0.08, rain)) : 0.15),
  });
  const topTen = top10 ? q({ key: `${s}_top10_${top10}`, section, kind: 'top_ten', prompt: `Top-10 finish for ${nameOf(w, top10)}?`, options: yesNo(10, 0.5), about: [top10] }) : null;
  const tm = pair ? teammates(w, section, `${s}_tm_${pair[0]}_${pair[1]}`, pair, 'teammate_race', 'Teammates: who finishes ahead?') : null;
  if (sprint) return [podium, neutral, wet, topTen, tm].filter((x): x is QuestionDef => !!x);
  const climber = q({
    key: `${s}_climber`, section, kind: 'biggest_climber', prompt: 'Charge of the race: who gains the most places from the grid?',
    options: driverOptions(w.drivers, 20, [band('nobody', 'Nobody gains a place', 40)]), multiCorrect: true,
  });
  // the live call: made in the first 10 minutes of the race, watching it
  const live = q({
    key: `${s}_live_lead_${LIVE_LAP}`, section, kind: 'leader_at_lap', prompt: `Live call: who leads after lap ${LIVE_LAP}?`,
    options: driverOptions(w.drivers, 15), pushable: false, minSources: 1, live: { offsetMin: 0, lengthMin: 10 },
  });
  return [
    podium,
    neutral,
    wet,
    q({ key: `${s}_fastest`, section, kind: 'fastest_lap', prompt: 'Fastest lap?', options: driverOptions(w.drivers, 15), minSources: 1 }),
    // the official one: F1's fan vote, announced on the world feed after the race; an admin confirms it
    q({ key: `${s}_dotd`, section, kind: 'driver_of_the_day', prompt: 'Driver of the Day (the fans\u2019 vote)?', options: driverOptions(w.drivers, 15), adminConfirmOnly: true, minSources: 1 }),
    topTen,
    tm,
    q({
      key: `${s}_dnf_count`, section, kind: 'non_finishers', prompt: 'How many cars fail to finish?',
      options: [band('0', 'None', 25), band('1_2', '1 – 2', 15, 10), band('3_4', '3 – 4', 15, 10), band('5', '5 or more', 25)],
    }),
    q({ key: `${s}_first_out`, section, kind: 'first_retirement', prompt: 'First retirement?', options: driverOptions(w.drivers, 20, [band('nobody', 'Nobody retires', 25)]) }),
    q({ key: `${s}_red`, section, kind: 'red_flag', prompt: 'Red flag?', options: yesNo(15, 0.15), minSources: 1 }),
    climber,
    live,
  ].filter((x): x is QuestionDef => !!x);
}

/** The section a question is settled and scored with. */
export const scoringSection = (q: QuestionDef): Section => q.scoredWith ?? q.section;

/** Every question on the card, section by section in session order. */
export function buildWeekendCard(w: WeekendDef): QuestionDef[] {
  const sections: Section[] = w.sprint ? ['sprint_qualifying', 'sprint', 'qualifying', 'race'] : ['qualifying', 'race'];
  return [
    ...sections.flatMap((s) => (s === 'sprint_qualifying' || s === 'qualifying' ? qualifyingSection(w, s) : raceSection(w, s))),
  ];
}

/**
 * Pre-season picks. Each one is made once and can't be changed, so calling it early (before
 * testing has shown anything) earns up to ×1.5. They lock at the first race of the season and
 * settle at the end of it.
 */
export function buildSeasonQuestions(drivers: Driver[], teams: Team[]): QuestionDef[] {
  const s = (def: Omit<QuestionDef, 'section' | 'pushable' | 'adminConfirmOnly' | 'minSources'>): QuestionDef => ({
    section: 'race', pushable: false, adminConfirmOnly: false, minSources: 2, ...def,
  });
  return [
    s({ key: 'wdc', kind: 'season_wdc', prompt: "Drivers' Champion", options: driverOptions(drivers, 50) }),
    s({
      key: 'wcc', kind: 'season_wcc', prompt: "Constructors' Champion",
      options: [...teams].sort((a, b) => a.name.localeCompare(b.name)).map((t) => ({ key: t.id, label: t.name, points: 40, pushPenalty: pen(0) })),
    }),
    s({
      key: 'winners', kind: 'season_winners', prompt: 'How many different race winners?',
      options: [band('1_3', '1 – 3', 30), band('4_5', '4 – 5', 20), band('6_7', '6 – 7', 25), band('8', '8 or more', 40)],
    }),
    s({ key: 'first_win', kind: 'season_first_win', prompt: 'Will someone win their first Grand Prix?', options: yesNo(20, 0.4) }),
  ];
}
