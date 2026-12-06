/**
 * Race control for the admin: the results queue (one tap with the sources' suggestion shown),
 * "Settle now", the emergency Parc Fermé, and whether the Autopilot is running.
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { invoke, q, rpc } from '@/lib/api';
import { Button, Card, Empty, ErrorText, Label, LoadError, Loading, Mono, P, Row, Screen, SectionHeader, Strong, Tag } from '@/components/ui';
import { DriverPicker } from '@/components/DriverPicker';
import { useConfirm } from '@/components/Confirm';
import { useAuth } from '@/providers/AuthProvider';
import { isDemo } from '@/lib/env';
import { countdown, when } from '@/lib/format';
import { sectionLabel } from '@/lib/weekend';
import type { OptionRow, QuestionRow, SessionRow } from '@/lib/types';
import { c, radius, sectionColor, space } from '@/theme/tokens';

type Queued = QuestionRow & { needs_reason: string | null; suggestion: string[] | 'void' | null; weekends: { name: string; round: number }; sessions: SessionRow };

export default function Admin() {
  const { profile } = useAuth();
  if (!profile?.is_admin) return <Screen><Empty icon="lock-closed-outline" title="Admins only" /></Screen>;
  return (
    <Screen>
      {isDemo ? <DemoTools /> : null}
      <AutopilotHealth />
      <Queue />
      <BankStatus />
      <UpcomingLocks />
    </Screen>
  );
}

/** A log line without the long web addresses: "HTTP 429 for https://…" → "busy (429)". */
function tidy(line: string): string {
  return line
    .replace(/\(?HTTP 429 for https?:\/\/\S+?\)?(?=\s|$)/g, 'source busy, retrying next run')
    .replace(/HTTP (\d{3}) for https?:\/\/\S+/g, 'HTTP $1')
    .replace(/\s+—\s+unchanged/g, '');
}

function AutopilotHealth() {
  const runs = useQuery({ queryKey: ['autopilot-runs'], queryFn: () => q<{ ran_at: string; ok: boolean; log: string[] }[]>(supabase.from('autopilot_runs').select('*').order('ran_at', { ascending: false }).limit(5)), refetchInterval: 60_000 });
  const qc = useQueryClient();
  const [full, setFull] = useState(false);
  const run = useMutation({ mutationFn: () => invoke<{ log: string[] }>('grand-pix-autopilot', {}), onSettled: () => qc.invalidateQueries() });
  const last = runs.data?.[0];
  const stale = !last || Date.now() - Date.parse(last.ran_at) > 40 * 60_000;
  const lines = (run.data?.log ?? last?.log ?? []).map(tidy);
  const shown = full ? lines : lines.slice(-4);
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Autopilot" action={<Tag label={stale ? 'Not running' : last!.ok ? 'Running' : 'Last run failed'} color={stale || !last!.ok ? c.bad : c.good} />} />
      <Card style={{ gap: space(2) }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Mono size={12} color={c.faint}>{last ? `LAST RUN ${when(last.ran_at).toUpperCase()}` : 'NO RUNS YET. SET UP supabase/cron.sql'}</Mono>
          {lines.length > 4 ? (
            <Pressable onPress={() => setFull(!full)} hitSlop={8}><Mono size={12} color={c.muted}>{full ? 'LESS' : `ALL ${lines.length}`}</Mono></Pressable>
          ) : null}
        </Row>
        {shown.map((l, i) => (
          <Row key={i} gap={2} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 6, backgroundColor: /FAILED|unreachable/.test(l) ? c.bad : /busy|downloading/.test(l) ? c.caution : c.good }} />
            <P muted={!/FAILED/.test(l)} style={{ flex: 1, fontSize: 13, color: /FAILED/.test(l) ? c.bad : undefined }} numberOfLines={full ? undefined : 2}>{l}</P>
          </Row>
        ))}
        <Button small variant="secondary" icon="play" title="Run now" loading={run.isPending} onPress={() => run.mutate()} />
        <ErrorText error={run.error} />
      </Card>
    </View>
  );
}

function Queue() {
  const queued = useQuery({
    queryKey: ['admin-queue'],
    queryFn: () => q<Queued[]>(supabase.from('questions').select('*, options(*), weekends(name, round), sessions!questions_scored_session_id_fkey(*)').eq('needs_admin', true).order('weekend_id')),
    refetchInterval: 60_000,
  });
  if (queued.isLoading) return <Loading />;
  if (queued.isError) return <LoadError error={queued.error} onRetry={() => queued.refetch()} />;
  const items = queued.data ?? [];
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Results queue" action={<Mono size={12} color={items.length ? c.caution : c.faint}>{items.length} WAITING</Mono>} />
      {items.length === 0 ? <P muted style={{ fontSize: 13.5 }}>Nothing needs you. Anything the sources disagree on lands here, and Driver of the Day if F1 hasn't announced it within 2 hours.</P> : null}
      {items.map((it) => <QueueItem key={it.id} item={it} />)}
    </View>
  );
}

function QueueItem({ item }: { item: Queued }) {
  const qc = useQueryClient();
  const ask = useConfirm();
  const [error, setError] = useState<unknown>(null);
  const options = [...item.options].sort((a, b) => a.sort - b.sort);
  const suggested = Array.isArray(item.suggestion) ? item.suggestion.map((id) => options.find((o) => o.id === id)?.label).filter(Boolean) : [];
  const answer = useMutation({
    mutationFn: async (v: { ids: string[]; void?: boolean }) => {
      await rpc('admin_answer', { p_question: item.id, p_option_ids: v.ids, p_void: !!v.void });
      return invoke<{ log: string[] }>('grand-pix-autopilot', { settle_session: item.scored_session_id });
    },
    onError: setError,
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-queue'] }),
  });
  const choose = async (o: OptionRow) => {
    if (await ask({ title: `${o.label}?`, message: `${item.prompt}, this is the answer everyone is scored on.`, confirmLabel: 'Confirm answer' })) answer.mutate({ ids: [o.id] });
  };
  return (
    <Card stripe={sectionColor[item.sessions?.kind ?? 'race']} style={{ gap: space(2.5) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>R{String(item.weekends?.round).padStart(2, '0')} · {item.weekends?.name} · {item.sessions ? sectionLabel(item.sessions.kind) : ''}</Label>
      </Row>
      <Strong style={{ fontSize: 16 }}>{item.prompt}</Strong>
      <P muted style={{ fontSize: 13 }}>{item.needs_reason ?? 'Needs a person'}</P>
      {suggested.length ? (
        <Row gap={2} style={{ backgroundColor: c.goldSoft, padding: space(3), borderRadius: radius.md }}>
          <Ionicons name="bulb-outline" size={16} color={c.gold} />
          <P style={{ flex: 1, fontSize: 14 }}>Sources say: <Strong style={{ fontSize: 14 }}>{suggested.join(' · ')}</Strong></P>
          {!item.ordered && suggested.length === (item.suggestion as string[]).length ? (
            <Button small variant="gold" title="Use it" loading={answer.isPending} onPress={() => answer.mutate({ ids: item.suggestion as string[] })} />
          ) : null}
        </Row>
      ) : item.suggestion === 'void' ? <P muted style={{ fontSize: 13 }}>Sources say this didn’t happen (void).</P> : null}
      {item.picks_allowed === 1 && options.length >= 8 ? (
        <DriverPicker options={options} teamOf={() => undefined} busy={answer.isPending} onChoose={choose} />
      ) : item.picks_allowed === 1 ? (
        <View style={{ gap: space(2) }}>{options.map((o) => <Button key={o.id} small variant="secondary" title={o.label} onPress={() => choose(o)} />)}</View>
      ) : (
        <P muted style={{ fontSize: 13 }}>Use the sources’ answer above, or void it.</P>
      )}
      <Pressable onPress={async () => { if (await ask({ title: 'Void this question?', message: 'Nobody scores on it and Push Laps on it are refunded.', confirmLabel: 'Void it', danger: true })) answer.mutate({ ids: [], void: true }); }}>
        <P style={{ fontSize: 13, color: c.bad }}>Void this question</P>
      </Pressable>
      {answer.data ? <Mono size={11.5} color={c.good}>{answer.data.log.join(' · ').toUpperCase()}</Mono> : null}
      <ErrorText error={error} />
    </Card>
  );
}

/** The next sections to lock, with the emergency button (spoilers leaked). */
function UpcomingLocks() {
  const ask = useConfirm();
  const qc = useQueryClient();
  const sessions = useQuery({
    queryKey: ['admin-sessions'],
    queryFn: () => q<(SessionRow & { weekends: { name: string; round: number } })[]>(supabase.from('sessions').select('*, weekends(name, round)').gt('locks_at', new Date().toISOString()).order('locks_at').limit(6)),
  });
  const lock = useMutation({ mutationFn: (id: string) => rpc('admin_lock_now', { p_session: id }), onSettled: () => qc.invalidateQueries() });
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Next Parc Fermé" />
      {(sessions.data ?? []).map((s) => (
        <Card key={s.id} stripe={sectionColor[s.kind]} style={{ gap: space(2) }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Strong>R{String(s.weekends.round).padStart(2, '0')} {s.weekends.name} · {sectionLabel(s.kind)}</Strong>
              <Mono size={11.5} color={c.faint}>LOCKS IN {countdown(s.locks_at).toUpperCase()}</Mono>
            </View>
            <Button small variant="danger" icon="lock-closed" title="Lock now" onPress={async () => {
              if (await ask({ title: 'Emergency Parc Fermé?', message: `Picks for ${sectionLabel(s.kind)} close right now, for everyone. Use it if results have leaked.`, confirmLabel: 'Lock now', danger: true })) lock.mutate(s.id);
            }} />
          </Row>
        </Card>
      ))}
      <ErrorText error={lock.error} />
    </View>
  );
}

/** OUTSIDE LINE: how many questions both sources agree on, and only the ones that need a look. */
function BankStatus() {
  const bank = useQuery({
    queryKey: ['admin-bank'],
    queryFn: () => q<{ key: string; active: boolean; verified_at: string | null; verify_note: string | null }[]>(supabase.from('ol_questions').select('key, active, verified_at, verify_note').order('key')),
    refetchInterval: 60_000,
  });
  const rows = bank.data ?? [];
  const live = rows.filter((r) => r.active).length;
  const waiting = rows.filter((r) => !r.active && !r.verified_at).length;
  const out = rows.filter((r) => !r.active && r.verified_at);
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Outside Line bank" action={<Mono size={12} color={out.length ? c.caution : c.good}>{live}/{rows.length} IN THE GAME</Mono>} />
      <Card style={{ gap: space(2.5) }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.borderStrong, overflow: 'hidden', flexDirection: 'row' }}>
          <View style={{ flex: live, backgroundColor: c.good }} />
          <View style={{ flex: out.length, backgroundColor: c.bad }} />
          <View style={{ flex: waiting }} />
        </View>
        <P muted style={{ fontSize: 13 }}>
          {waiting
            ? `${waiting} still being checked against the F1 history database. A few each run, done within a couple of hours.`
            : 'Every question is re-checked weekly against the F1 history database. Only ones that agree with the hand-checked answers are played.'}
        </P>
        {out.map((r) => (
          <View key={r.key} style={{ gap: 2 }}>
            <Mono size={12} color={c.bad}>{r.key}</Mono>
            <P muted style={{ fontSize: 12.5 }}>{r.verify_note ?? 'Out of rotation'}</P>
          </View>
        ))}
      </Card>
    </View>
  );
}

/** Demo only: play out this weekend with a made-up result, to preview the results screens. */
function DemoTools() {
  const qc = useQueryClient();
  const sim = useMutation({ mutationFn: () => invoke<{ log: string[] }>('grand-pix-autopilot', { demo_simulate: true }), onSettled: () => qc.invalidateQueries() });
  return (
    <Card tone="gold" style={{ gap: space(2) }}>
      <Tag label="Demo" color={c.gold} />
      <Strong>Simulate the weekend</Strong>
      <P muted style={{ fontSize: 13 }}>Plays out Abu Dhabi with a made-up result (labelled SIMULATED), so you can see results, points, the recap card and the standings. Nothing real is changed.</P>
      <Button small variant="gold" icon="play-forward" title="Simulate the weekend" loading={sim.isPending} onPress={() => sim.mutate()} />
      {sim.data ? <Mono size={11.5} color={c.good}>{sim.data.log.join(' ').toUpperCase()}</Mono> : null}
      <ErrorText error={sim.error} />
    </Card>
  );
}
