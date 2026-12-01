import { LEGEND_LAP, LEVELS, headToHead, levelFor, sectionXp, totalXp } from '../progress';
import type { ScoreRow } from '../types';

const row = (over: Partial<ScoreRow> = {}): ScoreRow => ({
  session_id: 's', weekend_id: 'w', group_id: null, user_id: 'u', points: 0, correct: 0, bold_correct: 0, exact_podiums: 0, first_pick_at: '', breakdown: [], ...over,
});
const pick = (correct: boolean, share = 0.5, isPush = false, isVoid = false) => ({ questionId: 'q', optionId: 'o', correct, isPush, void: isVoid, share, points: 0 });

describe('XP', () => {
  it('turning up, points (never negative) and the highlights', () => {
    expect(sectionXp(row())).toBe(20);
    expect(sectionXp(row({ points: -30 }))).toBe(20); // a bad weekend never takes XP away
    expect(sectionXp(row({ points: 50, exact_podiums: 1, breakdown: [pick(true, 0.1), pick(true, 0.6, true), pick(true, 0.05, false, true)] }))).toBe(20 + 50 + 10 + 15 + 25);
  });
  it('only the global league counts (group copies of the same section would double it)', () => {
    expect(totalXp([row({ points: 10 }), row({ points: 10, group_id: 'g' })])).toBe(30);
  });
});

describe('the career', () => {
  it('starts in Karting on the grid', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: 'Karting', progress: 0, sectors: 0, nextTitle: 'Formula 4', border: 'none' });
  });
  it('crossing the finish line moves you up a level', () => {
    expect(levelFor(LEVELS[1].xp - 1).level).toBe(1);
    expect(levelFor(LEVELS[1].xp)).toMatchObject({ level: 2, title: 'Formula 4', progress: 0 });
    expect(levelFor(LEVELS[2].xp).border).toBe('bronze');
    expect(levelFor(LEVELS[8].xp).border).toBe('purple');
  });
  it('sectors fill as you go round', () => {
    const mid = (LEVELS[1].xp + LEVELS[2].xp) / 2;
    expect(levelFor(mid).sectors).toBe(1);
    expect(levelFor(LEVELS[2].xp - 1).sectors).toBe(2);
  });
  it('Legend keeps going, one Legend lap at a time', () => {
    const legend = LEVELS[LEVELS.length - 1].xp;
    expect(levelFor(legend)).toMatchObject({ title: 'Legend', legendLaps: 0, border: 'chequered', nextTitle: 'Legend lap 1' });
    expect(levelFor(legend + LEGEND_LAP * 2 + 10)).toMatchObject({ legendLaps: 2, toNext: LEGEND_LAP - 10 });
  });
});

describe('head to head', () => {
  it('counts weekends you both played, by total points', () => {
    const me = [row({ weekend_id: 'a', points: 30 }), row({ weekend_id: 'a', points: 10 }), row({ weekend_id: 'b', points: 5 }), row({ weekend_id: 'c', points: 9 })];
    const them = [row({ weekend_id: 'a', points: 35 }), row({ weekend_id: 'b', points: 5 }), row({ weekend_id: 'd', points: 99 })];
    expect(headToHead(me, them)).toEqual({ weekends: 2, mine: 1, theirs: 0, tied: 1 });
  });
});
