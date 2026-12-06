import { resolveQuestion, type ResultReport } from '../consensus';

const R = (source: string, answer: ResultReport['answer'], extra: Partial<ResultReport> = {}): ResultReport => ({ questionId: 'q', source, answer, createdAt: '2027-03-14T18:00:00Z', ...extra });
const q = { id: 'q', optionIds: ['a', 'b', 'c'], adminConfirmOnly: false };

describe('consensus', () => {
  it('classification questions need both sources to agree', () => {
    expect(resolveQuestion(q, [R('openf1', ['a'])]).state).toBe('waiting');
    expect(resolveQuestion(q, [R('openf1', ['a']), R('jolpica', ['a'])])).toMatchObject({ state: 'settled', correctOptionIds: ['a'] });
    expect(resolveQuestion(q, [R('openf1', ['a']), R('jolpica', ['b'])]).state).toBe('manual');
  });
  it('single-source questions settle from one source', () => {
    expect(resolveQuestion({ ...q, minSources: 1 }, [R('openf1', ['b'])])).toMatchObject({ state: 'settled', correctOptionIds: ['b'] });
  });
  it('"can\'t tell" goes to a person', () => {
    expect(resolveQuestion({ ...q, minSources: 1 }, [R('openf1', null)]).state).toBe('manual');
  });
  it('ordered answers (podium): a different order is a disagreement, and order is kept', () => {
    const pod = { ...q, multiCorrect: true, ordered: true };
    expect(resolveQuestion(pod, [R('openf1', ['a', 'b', 'c']), R('jolpica', ['b', 'a', 'c'])]).state).toBe('manual');
    expect(resolveQuestion(pod, [R('openf1', ['c', 'a', 'b']), R('jolpica', ['c', 'a', 'b'])])).toMatchObject({ correctOptionIds: ['c', 'a', 'b'] });
  });
  it('Driver of the Day: only F1\u2019s own announcement or an admin, whose answer is final', () => {
    const dotd = { ...q, adminConfirmOnly: true, minSources: 1 };
    expect(resolveQuestion(dotd, [R('openf1', ['a'])]).state).toBe('waiting');
    expect(resolveQuestion(dotd, [R('openf1', ['a']), R('f1news', ['c'])])).toMatchObject({ state: 'settled', correctOptionIds: ['c'], by: 'sources' });
    expect(resolveQuestion(dotd, [R('f1news', ['zz'])]).state).toBe('manual');
    expect(resolveQuestion(dotd, [R('f1news', ['c']), R('admin', ['b'], { isAdmin: true })])).toMatchObject({ correctOptionIds: ['b'], by: 'admin' });
    expect(resolveQuestion(dotd, [R('admin', ['b'], { isAdmin: true })])).toMatchObject({ state: 'settled', correctOptionIds: ['b'], by: 'admin' });
  });
});
