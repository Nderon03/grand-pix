/** Grand Pix's "Your week": last week's sessions, your best and worst call (see YourWeek.tsx). */
import React, { useMemo } from 'react';
import { useMyScores, useQuestions, useReveals } from '@/lib/data';
import { useAuth } from '@/providers/AuthProvider';
import { lastWeek, useShowYourWeek, YourWeek } from './YourWeek';
import type { Weekend } from '@/lib/types';

const pct = (share: number) => `${Math.max(1, Math.round(share * 100))}%`;

export function YourWeekHere({ weekends }: { weekends: Weekend[] }) {
  const { profile } = useAuth();
  const [show, close] = useShowYourWeek();
  const scores = useMyScores();
  const reveals = useReveals();
  const week = useMemo(() => {
    if (!show || !scores.data || !reveals.data) return null;
    const { from, to } = lastWeek();
    const spoilerFree = profile?.spoiler_free !== false;
    const sessions = new Map(weekends.flatMap((w) => w.sessions.map((s) => [s.id, { s, w }] as const)));
    const mine = scores.data.filter((r) => {
      const x = sessions.get(r.session_id);
      return x && Date.parse(x.s.ends_at) >= from && Date.parse(x.s.ends_at) < to && !(spoilerFree && !reveals.data!.has(r.session_id));
    });
    const calls = mine.flatMap((r) => r.breakdown.filter((b) => !b.void).map((b) => ({ ...b, weekend: r.weekend_id })));
    if (!calls.length) return null;
    const best = calls.filter((b) => b.correct).sort((a, b) => a.share - b.share || b.points - a.points)[0];
    const worst = calls.filter((b) => !b.correct && b.share >= 0.5).sort((a, b) => b.share - a.share)[0];
    return { points: mine.reduce((n, r) => n + r.points, 0), calls: calls.length, best, worst };
  }, [show, scores.data, reveals.data, weekends, profile?.spoiler_free]);
  const bq = useQuestions(week?.best?.weekend);
  const wq = useQuestions(week?.worst?.weekend);
  if (!week) return null;
  const label = (qs: typeof bq.data, qid?: string, oid?: string) => {
    const q = qs?.find((x) => x.id === qid);
    return { prompt: q?.prompt ?? '', option: q?.options.find((o) => o.id === oid)?.label ?? '' };
  };
  const b = week.best && label(bq.data, week.best.questionId, week.best.optionId);
  const w = week.worst && label(wq.data, week.worst.questionId, week.worst.optionId);
  return (
    <YourWeek
      onClose={close}
      summary={{
        points: week.points,
        calls: week.calls,
        best: week.best && b?.option ? { title: b.option, detail: `${b.prompt} Only ${pct(week.best.share)} picked it.` } : null,
        worst: week.worst && w?.option ? { title: w.option, detail: `${w.prompt} ${pct(week.worst.share)} of players got this one.` } : null,
      }}
    />
  );
}
