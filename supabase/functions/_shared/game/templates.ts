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
  /** drivers near the Q3 cut-off: "Will X reach Q3?" (1–2) */
  q3Watch: string[];
  /** 4–5 drivers who could be caught out in Q1 */
  q1Watch: string[];
  /** drivers near the points: "Top-10 finish for X?" (1–2) */
  topTenWatch: string[];
}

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
  const sprint = section === 'sprint_qualifying';
  const s = sprint ? 'sq' : 'q';
  const label = sprint ? 'Sprint pole' : 'Pole';
  const out: QuestionDef[] = [
    q({ key: `${s}_pole`, section, kind: 'pole', prompt: `${label}: who takes it?`, options: driverOptions(w.drivers, 15) }),
    q({ key: `${s}_p2`, section, kind: 'front_row_p2', prompt: 'Who joins them on the front row?', options: driverOptions(w.drivers, 15) }),
  ];
  if (!sprint) {
    out.push(
      q({
        key: `${s}_best_team`, section, kind: 'best_team_quali', prompt: 'Which team qualifies highest?',
        options: [...w.teams].sort((a, b) => a.name.localeCompare(b.name)).map((t) => ({ key: t.id, label: t.name, points: 10, pushPenalty: pen(0) })),
      }),
      q({
        key: `${s}_gap`, section, kind: 'pole_gap', prompt: 'Gap from pole to P2?',
        options: [band('lt100', 'Under 0.1s', 15, 15), band('100_250', '0.1s – 0.25s', 15, 10), band('gt250', 'Over 0.25s', 25)],
      }),
      q({
        key: `${s}_out_q1`, section, kind: 'out_in_q1', multiCorrect: true, pushable: false,
        prompt: 'Which of these is knocked out in Q1?',
        options: [...w.q1Watch.map((id) => ({ key: id, label: nameOf(w, id), points: 20, pushPenalty: pen(0) })), band('none', 'None of them', 10)],
        about: w.q1Watch,
      }),
    );
    for (const id of w.q3Watch) {
      out.push(q({ key: `${s}_q3_${id}`, section, kind: 'reaches_q3', prompt: `Will ${nameOf(w, id)} reach Q3?`, options: yesNo(10, 0.5), about: [id] }));
    }
  }
  for (const [a, b] of w.teammateBattles) {
    out.push(
      q({
        key: `${s}_tm_${a}_${b}`, section, kind: 'teammate_quali', prompt: `Teammates: who qualifies ahead?`,
        options: [a, b].map((id) => ({ key: id, label: nameOf(w, id), points: 10, pushPenalty: pen(0) })), about: [a, b],
      }),
    );
  }
  return out;
}

function raceSection(w: WeekendDef, section: Section): QuestionDef[] {
  const sprint = section === 'sprint';
  const s = sprint ? 'sr' : 'r';
  const out: QuestionDef[] = [
    q({ key: `${s}_winner`, section, kind: 'winner', prompt: sprint ? 'Who wins the Sprint?' : 'Who wins the race?', options: driverOptions(w.drivers, 10) }),
    q({
      key: `${s}_podium`, section, kind: 'podium', prompt: 'Call the podium: P1, P2, P3',
      options: driverOptions(w.drivers, 10), picks: 3, ordered: true, orderBonus: 30, multiCorrect: true, pushable: false,
    }),
    q({ key: `${s}_pole_wins`, section, kind: 'pole_wins', prompt: 'Does the pole sitter win?', options: yesNo(10, sprint ? 0.5 : 0.45) }),
    q({ key: `${s}_sc`, section, kind: 'safety_car', prompt: 'Safety car?', options: yesNo(10, sprint ? 0.35 : 0.6), minSources: 1 }),
    q({ key: `${s}_wet`, section, kind: 'wet_tyres', prompt: 'Will inters or wets be used?', options: yesNo(15, 0.15), minSources: 1 }),
  ];
  if (!sprint) {
    out.push(
      q({ key: `${s}_fastest`, section, kind: 'fastest_lap', prompt: 'Fastest lap?', options: driverOptions(w.drivers, 15), minSources: 1 }),
      q({
        key: `${s}_winner_grid`, section, kind: 'winner_grid', prompt: "Where does the winner start?",
        options: [band('p1', 'Pole', 10, 15), band('p2_3', 'P2 – P3', 10, 10), band('p4_10', 'P4 – P10', 25), band('p11', 'P11 or lower', 40)],
      }),
      q({ key: `${s}_vsc`, section, kind: 'virtual_safety_car', prompt: 'Virtual safety car?', options: yesNo(10, 0.5), minSources: 1 }),
      q({ key: `${s}_red`, section, kind: 'red_flag', prompt: 'Red flag?', options: yesNo(15, 0.15), minSources: 1 }),
      q({
        key: `${s}_dnf_count`, section, kind: 'non_finishers', prompt: 'How many cars fail to finish?',
        options: [band('0', 'None', 25), band('1_2', '1 – 2', 15, 10), band('3_4', '3 – 4', 15, 10), band('5', '5 or more', 25)],
      }),
      q({
        key: `${s}_first_out`, section, kind: 'first_retirement', prompt: 'First retirement?',
        options: driverOptions(w.drivers, 20, [band('nobody', 'Nobody retires', 25)]),
      }),
      q({ key: `${s}_dotd`, section, kind: 'driver_of_the_day', prompt: 'Driver of the Day?', options: driverOptions(w.drivers, 15), adminConfirmOnly: true, minSources: 1 }),
    );
    for (const id of w.topTenWatch) {
      out.push(q({ key: `${s}_top10_${id}`, section, kind: 'top_ten', prompt: `Top-10 finish for ${nameOf(w, id)}?`, options: yesNo(10, 0.5), about: [id] }));
    }
  }
  for (const [a, b] of w.teammateBattles) {
    out.push(
      q({
        key: `${s}_tm_${a}_${b}`, section, kind: 'teammate_race', prompt: 'Teammates: who finishes ahead?',
        options: [a, b].map((id) => ({ key: id, label: nameOf(w, id), points: 10, pushPenalty: pen(0) })), about: [a, b],
      }),
    );
  }
  return out;
}

function weekendQuestions(w: WeekendDef, first: Section): QuestionDef[] {
  const out = [
    q({ key: 'w_chelem', section: first, scoredWith: 'race', kind: 'grand_chelem', weekend: true, prompt: 'Will one driver take pole, the win and fastest lap?', options: yesNo(15, 0.12), minSources: 1 }),
  ];
  if (w.sprint) {
    out.push(q({ key: 'w_sprint_double', section: first, scoredWith: 'race', kind: 'sprint_winner_wins_race', weekend: true, prompt: 'Will the Sprint winner also win the race?', options: yesNo(10, 0.35) }));
  }
  return out;
}

/** The section a question is settled and scored with. */
export const scoringSection = (q: QuestionDef): Section => q.scoredWith ?? q.section;

/** Every question on the card, weekend questions first, then section by section in session order. */
export function buildWeekendCard(w: WeekendDef): QuestionDef[] {
  const sections: Section[] = w.sprint ? ['sprint_qualifying', 'sprint', 'qualifying', 'race'] : ['qualifying', 'race'];
  return [
    ...weekendQuestions(w, sections[0]),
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
