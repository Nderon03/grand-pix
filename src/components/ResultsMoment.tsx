/**
 * "Results are in": when a section you played has been scored and you haven't seen it, a full-
 * screen moment on Race week (the same one all three apps use: RevealMoment.tsx). Reveal → your
 * points count up, where it left you, your best call → the full card. Seen is remembered on this
 * device, and revealing also lifts Spoiler Shield for that section.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuestions, useReveal, useReveals, useWeekendScores } from '@/lib/data';
import { resultsFinal, sectionLabel } from '@/lib/weekend';
import { useAuth } from '@/providers/AuthProvider';
import { PixMark } from './Logo';
import { Button } from './ui';
import { RevealGate, RevealModal, ScoreReveal } from './RevealMoment';
import { space } from '@/theme/tokens';
import type { SessionRow, Weekend } from '@/lib/types';

const SEEN = 'gp-seen-results-v1';
let closedThisVisit = false;

export function ResultsMoment({ weekends, now }: { weekends: Weekend[]; now: number }) {
  const { userId } = useAuth();
  const reveals = useReveals();
  const reveal = useReveal();
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const [open, setOpen] = useState(!closedThisVisit);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([AsyncStorage.getItem(SEEN), AsyncStorage.getItem('seen-intro-v2')])
      .then(([v, intro]) => setSeen(intro ? new Set(JSON.parse(v ?? '[]') as string[]) : null))
      .catch(() => setSeen(null));
  }, []);

  // the latest weekend with a section scored in the last 4 days
  const weekend = useMemo(() => weekends
    .filter((w) => w.sessions.some((s) => s.status === 'settled' && !s.cancelled && now - Date.parse(s.ends_at) < 4 * 86_400_000))
    .sort((a, b) => Date.parse(b.sessions[b.sessions.length - 1]?.ends_at ?? '') - Date.parse(a.sessions[a.sessions.length - 1]?.ends_at ?? ''))[0], [weekends, now]);
  const scores = useWeekendScores(weekend?.id, 'global', !!weekend && !!seen);
  const questions = useQuestions(seen && weekend ? weekend.id : undefined);

  const unseen = useMemo(() => {
    if (!weekend || !seen || !scores.data || !reveals.data) return [] as SessionRow[];
    const mine = new Set(scores.data.filter((r) => r.user_id === userId).map((r) => r.session_id));
    return weekend.sessions
      .filter((s) => s.status === 'settled' && mine.has(s.id) && !seen.has(s.id) && now - Date.parse(s.ends_at) < 4 * 86_400_000)
      .sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  }, [weekend, seen, scores.data, reveals.data, userId, now]);

  if (!open || !weekend || !seen) return null;
  const session = shown ? weekend.sessions.find((s) => s.id === shown) : unseen[0];
  if (!session) return null;
  const close = () => { closedThisVisit = true; setOpen(false); };
  const markSeen = (id: string) => {
    const next = new Set(seen).add(id);
    setSeen(next);
    AsyncStorage.setItem(SEEN, JSON.stringify([...next].slice(-60))).catch(() => {});
  };

  if (!shown) {
    return (
      <RevealModal onClose={close}>
        <RevealGate
          mark={<PixMark size={72} />}
          title={`${sectionLabel(session.kind)} · ${weekend.name}`}
          blurb={`${unseen.length > 1 ? `${unseen.length} results are waiting.` : 'Your picks have been scored.'} Ready to see how you did?`}
          onReveal={() => { markSeen(session.id); if (!reveals.data?.has(session.id)) reveal.mutate(session.id); setShown(session.id); }}
          onLater={close}
        />
      </RevealModal>
    );
  }

  const rows = (scores.data ?? []).filter((r) => r.session_id === session.id).sort((a, b) => b.points - a.points);
  const me = rows.find((r) => r.user_id === userId);
  const live = me?.breakdown.filter((b) => !b.void) ?? [];
  const best = [...live].filter((b) => b.correct).sort((a, b) => a.share - b.share || b.points - a.points)[0];
  const q = best && questions.data?.find((x) => x.id === best.questionId);
  const o = q?.options.find((x) => x.id === best.optionId);
  const next = unseen.find((s) => s.id !== session.id);
  return (
    <RevealModal onClose={close}>
      {me ? (
        <ScoreReveal
          label={`${sectionLabel(session.kind)} · ${weekend.name}`}
          points={me.points}
          rank={rows.findIndex((r) => r.user_id === userId) + 1}
          of={rows.length}
          line={`${me.correct} of ${live.length} picks right${me.bold_correct ? ` · ${me.bold_correct} Send It${me.bold_correct > 1 ? 's' : ''}` : ''}`}
          best={q && o ? { title: o.label, detail: `${q.prompt} Only ${Math.max(1, Math.round(best!.share * 100))}% picked it. +${best!.points}` } : null}
          tag={resultsFinal(session, now) ? null : 'PROVISIONAL'}
        />
      ) : null}
      <View style={{ gap: space(2) }}>
        {next ? <Button title={`Next: ${sectionLabel(next.kind)}`} icon="arrow-forward" onPress={() => setShown(null)} /> : null}
        <Button title="See the full card" variant={next ? 'secondary' : 'primary'} icon="list" onPress={() => { close(); router.push(`/weekend/${weekend.id}`); }} />
        <Button title="Home" variant="ghost" onPress={close} />
      </View>
    </RevealModal>
  );
}
