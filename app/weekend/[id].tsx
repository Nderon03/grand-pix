import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useAllPicks, useClearPick, useConfirmPicks, useEntries, useGroup, useMyConfirmations, useMyGroups, useMyPicks, useQuestions,
  useReveal, useReveals, useSplit, useSubmitPick, useWeekend, useWeekendScores,
} from '@/lib/data';
import { Button, Card, Chequer, Chip, Disclaimer, Display, Empty, ErrorText, H2, Label, LoadError, Loading, Mono, P, Pill, ProgressBar, Row, Screen, Strong, Tag } from '@/components/ui';
import { LightsCelebration } from '@/components/StartLights';
import { ChequeredFlag } from '@/components/ChequeredFlag';
import { Receipt } from '@/components/Receipt';
import { MatesPushes } from '@/components/MatesPushes';
import { DriverPicker } from '@/components/DriverPicker';
import { DriverTag, LapBar, PointsBadge, SessionClock } from '@/components/Broadcast';
import { useCareer } from '@/lib/data';
import { clock, countdown, when } from '@/lib/format';
import { SECTION_SHORT, STEP_LABEL, defaultSection, finalAt, gridIsSet, isDriverList, sectionLabel, liveWindow, resultsFinal, sectionProgress, sectorState, shielded } from '@/lib/weekend';
import type { Breakdown, OptionRow, PickRow, QuestionRow, ScoreRow, SessionRow, Weekend } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { c, driverCode, font, radius, sectionColor, space, teamColor } from '@/theme/tokens';
import { Flag, WeekendBackdrop } from '@/components/Flag';
import { countryOf } from '@/lib/flags';
import { UpdatedAgo } from '@/components/UpdatedAgo';

const native = Platform.OS !== 'web';
const buzz = (strong = false) => {
  if (Platform.OS !== 'web') (strong ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) : Haptics.selectionAsync()).catch(() => {});
};

export default function WeekendScreen() {
  const { id, section: sectionParam } = useLocalSearchParams<{ id: string; section?: string }>();
  const weekend = useWeekend(id);
  const questions = useQuestions(id);
  const mine = useMyPicks(id);
  const [now, setNow] = useState(Date.now());
  const [sectionId, setSectionId] = useState<string | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const w = weekend.data;
  useEffect(() => {
    if (!w || sectionId) return;
    const fromLink = w.sessions.find((s) => s.kind === sectionParam);
    setSectionId((fromLink ?? defaultSection(w, Date.now()))?.id ?? null);
  }, [w, sectionId, sectionParam]);

  if (weekend.isLoading || questions.isLoading) return <Loading />;
  if (weekend.isError || questions.isError) return <LoadError error={weekend.error ?? questions.error} onRetry={() => { weekend.refetch(); questions.refetch(); }} />;
  if (!w) return <Screen><Empty title="Weekend not found" icon="help-circle-outline" /></Screen>;

  const session = w.sessions.find((s) => s.id === sectionId) ?? w.sessions[0];
  const picks = mine.data ?? [];
  const qs = questions.data ?? [];
  const race = w.sessions.find((s) => s.kind === 'race');

  return (
    <Screen>
      <Stack.Screen options={{ title: '' }} />
      <View style={{ gap: space(2.5), ...(countryOf(w.name) ? { padding: space(4), borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border } : {}) }}>
        {countryOf(w.name) ? <WeekendBackdrop country={countryOf(w.name)!} name={w.name} /> : null}
        <Row gap={2}>
          {countryOf(w.name) ? <Flag country={countryOf(w.name)!} width={34} /> : null}
          <Tag label={`R${String(w.round).padStart(2, '0')}`} color={c.primary} />
          {w.sprint ? <Tag label="Sprint weekend" color={sectionColor.sprint} solid={false} /> : null}
        </Row>
        <Display>{w.name}</Display>
        <Row gap={3}>
          <Chequer width={72} cell={5} />
          {race ? <Mono size={12} color={c.faint}>RACE · {when(race.scheduled_start).toUpperCase()}</Mono> : null}
        </Row>
      </View>

      {w.simulated ? (
        <Card tone="gold" style={{ padding: space(3), gap: 2 }}>
          <Tag label="Simulated" color={c.gold} />
          <P style={{ fontSize: 13.5 }}>Demo only: this result is made up so you can see the results screens. It is not the real race.</P>
        </Card>
      ) : null}

      <SectionTabs weekend={w} questions={qs} picks={picks} current={session?.id} now={now} onChange={(sid) => { buzz(); setSectionId(sid); }} />
      {w.status === 'published' ? <P muted style={{ fontSize: 13 }}>Tap a section above. Answer each question, then <Strong style={{ fontSize: 13 }}>Confirm</Strong>, the lights go green. Each section locks when its session starts.</P> : null}

      {session ? <SectionView key={session.id} weekend={w} session={session} questions={qs} picks={picks} now={now} onSelect={setSectionId} /> : null}
      <Disclaimer />
    </Screen>
  );
}

/** The weekend as one lap: each section is a sector, coloured like sector times. Tap to open it. */
function SectionTabs({ weekend, questions, picks, current, now, onChange }: { weekend: Weekend; questions: QuestionRow[]; picks: PickRow[]; current?: string; now: number; onChange: (id: string) => void }) {
  const confirmed = useMyConfirmations(weekend.id, weekend.sessions.map((s) => s.id));
  return (
    <LapBar
      current={current}
      onSelect={onChange}
      sectors={weekend.sessions.filter((s) => !s.cancelled).map((s) => {
        const st = sectorState(s, questions, picks, confirmed.data ?? new Set(), now);
        const p = sectionProgress(questions, picks, s.id);
        return { id: s.id, label: sectionLabel(s.kind), short: SECTION_SHORT[s.kind], state: st, sub: st === 'settled' ? (resultsFinal(s, now) ? 'RESULTS' : 'PROVISIONAL') : st === 'locked' ? 'PARC FERMÉ' : `${p.made}/${p.needed} · ${countdown(s.locks_at, now).toUpperCase()}` };
      })}
    />
  );
}

function SectionView({ weekend, session, questions, picks, now, onSelect }: { weekend: Weekend; session: SessionRow; questions: QuestionRow[]; picks: PickRow[]; now: number; onSelect: (sessionId: string) => void }) {
  const { profile, userId } = useAuth();
  const groups = useMyGroups();
  const reveals = useReveals();
  const reveal = useReveal();
  const [league, setLeague] = useState<string>('global');
  const [showHelp, setShowHelp] = useState(false);
  useEffect(() => {
    if (groups.data?.length && league === 'global') setLeague(groups.data[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.data?.length]);

  const locked = Date.parse(session.locks_at) <= now;
  const settled = session.status === 'settled';
  const hidden = shielded(session, profile?.spoiler_free !== false, reveals.data ?? new Set());
  const mine = questions.filter((q) => q.session_id === session.id);
  const weekendQs = mine.filter((q) => q.is_weekend);
  const sessionQs = mine.filter((q) => !q.is_weekend && q.live_length_min == null);
  const liveQs = mine.filter((q) => !q.is_weekend && q.live_length_min != null);
  const progress = sectionProgress(questions, picks, session.id);
  const allPicks = useAllPicks(weekend.id, locked);
  const split = useSplit(session.id, league, locked);
  const scores = useWeekendScores(weekend.id, league, settled && !hidden);
  const groupInfo = useGroup(league !== 'global' ? league : undefined);
  const names = new Map((groupInfo.data?.members ?? []).map((m) => [m.user_id, m.profiles?.display_name ?? 'Someone']));
  const myScore = (scores.data ?? []).find((r) => r.user_id === userId && r.session_id === session.id);
  // weekend questions are scored with the race, so their points live on the race's score row
  const raceSession = weekend.sessions.find((s) => s.kind === 'race');
  const raceScore = (scores.data ?? []).find((r) => r.user_id === userId && r.session_id === raceSession?.id);
  const breakdownFor = (q: QuestionRow): Breakdown[] => [...(myScore?.breakdown ?? []), ...(q.is_weekend ? raceScore?.breakdown ?? [] : [])].filter((b) => b.questionId === q.id);
  const myPicks = picks.filter((p) => p.session_id === session.id);
  const color = sectionColor[session.kind];
  const fresh = useWeekend(weekend.id); // the same cached query as the page: when it last checked

  const block = (q: QuestionRow, onPicked?: () => void) => (
    <QuestionBlock
      key={q.id}
      weekendId={weekend.id}
      q={q}
      picks={myPicks.filter((p) => p.question_id === q.id)}
      pushHere={myPicks.find((p) => p.is_push)?.question_id}
      locked={locked}
      results={(settled || (q.is_weekend && raceSession?.status === 'settled')) && !hidden && q.status !== 'open'}
      split={split.data?.filter((x) => x.question_id === q.id)}
      groupPicks={league !== 'global' ? (allPicks.data ?? []).filter((p) => p.question_id === q.id && names.has(p.user_id)) : []}
      names={names}
      breakdown={breakdownFor(q)}
      onPicked={onPicked}
    />
  );

  return (
    <View style={{ gap: space(4) }}>
      {!locked ? (
        <View style={{ gap: space(2) }}>
          <SessionClock target={session.locks_at} label={sectionLabel(session.kind)} color={color} />
          <Row style={{ flexWrap: 'wrap' }}>
            {progress.needed ? <Pill label={progress.push ? 'Push Lap set' : 'Push Lap unused'} icon="flash" color={progress.push ? c.push : c.faint} solid={!!progress.push} /> : null}
            <Mono size={11.5} color={c.faint}>LIGHTS OUT {when(session.scheduled_start).toUpperCase()}</Mono>
          </Row>
          {progress.needed ? (
            <View style={{ gap: space(1.5) }}>
              <ProgressBar value={progress.made / progress.needed} color={progress.done ? c.good : color} />
              <Row style={{ justifyContent: 'space-between' }}>
                <P muted style={{ fontSize: 13 }}>{progress.made} of {progress.needed} answered</P>
                <Pressable onPress={() => setShowHelp((v) => !v)} accessibilityRole="button" hitSlop={8}>
                  <Row gap={1}><Ionicons name="help-circle-outline" size={15} color={c.muted} /><P muted style={{ fontSize: 13 }}>How points work</P></Row>
                </Pressable>
              </Row>
            </View>
          ) : null}
        </View>
      ) : null}

      {showHelp ? <HowItWorks /> : null}

      {gridIsSet(weekend, session, now) ? (
        <Card tone="gold" style={{ padding: space(3.5), gap: space(1) }}>
          <Row gap={2}><Ionicons name="grid-outline" size={16} color={c.gold} /><Strong>The grid’s set</Strong></Row>
          <P muted style={{ fontSize: 13.5 }}>{session.kind === 'sprint' ? 'Sprint Qualifying' : 'Qualifying'} is done. Your {sectionLabel(session.kind)} picks stay open until lights out. Change anything you like.</P>
        </Card>
      ) : null}

      {locked && !settled ? <><ChequeredFlag title="Parc fermé" caption="Picks are locked. Results go out about 30 minutes after the session, checked against two timing sources, and are final 3 hours after it." /><UpdatedAgo at={fresh.dataUpdatedAt} style={{ textAlign: 'center', marginTop: -space(1) }} /></> : null}
      {settled && !hidden ? <ChequeredFlag title="Chequered flag" caption={resultsFinal(session, now) ? `${sectionLabel(session.kind)} results are in. Here's how you did.` : `Provisional ${sectionLabel(session.kind)} results. Final at ${clock(finalAt(session))}, once the stewards are done; any change rescores automatically.`} /> : null}
      {locked ? <MatesPushes sessionId={session.id} picks={allPicks.data ?? []} questions={questions} /> : null}

      {locked && (groups.data?.length ?? 0) > 0 && !hidden ? (
        <Row style={{ flexWrap: 'wrap' }}>
          {groups.data!.map((g) => <Chip key={g.id} label={g.name} icon="people" active={league === g.id} onPress={() => setLeague(g.id)} />)}
          <Chip label="Everyone" icon="globe-outline" active={league === 'global'} onPress={() => setLeague('global')} />
        </Row>
      ) : null}

      {hidden ? (
        <Card style={{ alignItems: 'center', paddingVertical: space(8), gap: space(3) }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="eye-off" size={26} color={c.primary} />
          </View>
          <H2 style={{ textAlign: 'center' }}>{sectionLabel(session.kind)} results are in</H2>
          <P muted style={{ textAlign: 'center', maxWidth: 320 }}>Spoiler Shield is on. Nothing is shown until you tap. Watch it first if you haven’t.</P>
          <Button title="Reveal results" icon="eye-outline" onPress={() => reveal.mutate(session.id)} loading={reveal.isPending} />
        </Card>
      ) : null}

      {settled && !hidden && myScore ? (
        <SectionResult
          score={myScore}
          all={scores.data ?? []}
          session={session}
          weekend={weekend}
          questions={mine}
          // the weekend recap totals every section — only once you've seen them all
          everythingRevealed={weekend.sessions.every((s) => !shielded(s, profile?.spoiler_free !== false, reveals.data ?? new Set()))}
        />
      ) : null}

      {mine.length === 0 ? <Empty icon="hourglass-outline" title="Questions coming soon" body="This section fills in automatically before the weekend. You’ll get a notification when it’s ready." /> : null}

      {!hidden ? (
        <>
          {weekendQs.length ? (
            <View style={{ gap: space(2) }}>
              <Label color={c.gold}>Weekend questions · scored after the race</Label>
              {!locked ? <Stepper questions={weekendQs} picks={myPicks} render={block} /> : <Card style={{ padding: 0, gap: 0 }}>{weekendQs.map((q) => block(q))}</Card>}
            </View>
          ) : null}
          {sessionQs.length ? (
            <View style={{ gap: space(2) }}>
              {weekendQs.length ? <Label color={color}>{sectionLabel(session.kind)}</Label> : null}
              {!locked ? <Stepper questions={sessionQs} picks={myPicks} render={block} /> : <Card style={{ padding: 0, gap: 0 }}>{sessionQs.map((q) => block(q))}</Card>}
            </View>
          ) : null}
          {liveQs.map((q) => {
            const win = liveWindow(q, session)!;
            const open = now >= win.opens && now < win.closes;
            return (
              <View key={q.id} style={{ gap: space(2) }}>
                <Row gap={2}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: open ? c.bad : c.surfaceAlt }}>
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: open ? '#FFFFFF' : c.bad }} />
                    <Text style={{ fontFamily: font.bodySemi, fontSize: 11.5, letterSpacing: 1, color: open ? '#FFFFFF' : c.text }}>LIVE CALL</Text>
                  </View>
                  <P muted style={{ fontSize: 12.5, flex: 1 }}>
                    {now < win.opens ? `Opens at lights out, for ${q.live_length_min} minutes. Watch the start, then call it.`
                      : open ? `Closes in ${countdown(new Date(win.closes).toISOString(), now)}. Hidden from everyone until then.`
                      : 'Closed.'}
                  </P>
                </Row>
                {now < win.opens ? (
                  <Card><P style={{ fontFamily: font.bodySemi }}>{q.prompt}</P><P faint style={{ fontSize: 12.5 }}>+{q.options[0]?.points ?? 15}, more if few others call it.</P></Card>
                ) : (
                  <Card style={{ padding: 0, gap: 0, borderColor: open ? c.bad : c.border }}>{(() => {
                    const b = block(q);
                    return React.cloneElement(b as React.ReactElement<{ locked: boolean }>, { locked: !open });
                  })()}</Card>
                )}
              </View>
            );
          })}
        </>
      ) : null}

      {!locked && progress.needed ? <ConfirmBar weekend={weekend} session={session} left={progress.needed - progress.made} onNext={onSelect} /> : null}
    </View>
  );
}

/** The end of a section: Confirm picks → five reds … GREEN → back home or on to the next section. */
function ConfirmBar({ weekend, session, left, onNext }: { weekend: Weekend; session: SessionRow; left: number; onNext: (sessionId: string) => void }) {
  const confirmed = useMyConfirmations(weekend.id, weekend.sessions.map((s) => s.id));
  const confirm = useConfirmPicks(weekend.id);
  const [party, setParty] = useState(false);
  const next = weekend.sessions.find((s) => Date.parse(s.scheduled_start) > Date.parse(session.scheduled_start) && !s.cancelled && !confirmed.data?.has(s.id));
  if (left > 0) {
    return (
      <Card style={{ alignItems: 'center', gap: space(1), paddingVertical: space(4) }}>
        <Strong>{left} {left === 1 ? 'pick' : 'picks'} to go</Strong>
        <P muted style={{ fontSize: 13 }}>Make every pick, then confirm this section.</P>
      </Card>
    );
  }
  return (
    <>
      {confirmed.data?.has(session.id) ? (
        <Card tone="good" style={{ gap: space(2), alignItems: 'center', paddingVertical: space(4) }}>
          <Row gap={2}><Ionicons name="checkmark-done-circle" size={20} color={c.good} /><Strong>{sectionLabel(session.kind)} picks confirmed</Strong></Row>
          <P muted style={{ fontSize: 13, textAlign: 'center' }}>You can still change anything until Parc Fermé.</P>
        </Card>
      ) : (
        <View style={{ gap: space(2) }}>
          <Button title={`Confirm ${sectionLabel(session.kind)} picks`} variant="good" icon="checkmark-done" onPress={() => confirm.mutate(session.id, { onSuccess: () => setParty(true) })} loading={confirm.isPending} />
          <ErrorText error={confirm.error} />
        </View>
      )}
      <LightsCelebration
        visible={party}
        title="Picks confirmed"
        body={`${sectionLabel(session.kind)} · ${weekend.name}. We’ll tell you when the results are in. Never what they are.`}
        primary={next
          ? { label: `On to ${sectionLabel(next.kind)}`, onPress: () => { setParty(false); onNext(next.id); } }
          : { label: 'Back to home', onPress: () => { setParty(false); router.replace('/'); } }}
        secondary={next ? { label: 'Back to home', onPress: () => { setParty(false); router.replace('/'); } } : { label: 'Keep looking at my card', onPress: () => setParty(false) }}
      />
    </>
  );
}

function HowItWorks() {
  const rows: [React.ComponentProps<typeof Ionicons>['name'], string, string, string][] = [
    ['hand-left-outline', c.primary, 'Pick', 'One tap saves. Nobody sees your picks until this section goes into Parc Fermé.'],
    ['trending-up-outline', c.primary, 'Bold Call', 'The fewer people who made your pick, the more it’s worth when it lands: ×1 if everyone had it, ×2.5 at 1 in 4, up to ×3. That’s a Send It.'],
    ['flash', c.push, 'Push Lap', 'One per section: ×2 if right, up to ×3 if hardly anyone else made that pick. A wrong Push costs points: more on a safe pick, as little as 5 on a long shot.'],
    ['podium-outline', c.gold, 'Podium', 'Points for every driver on the podium, more for the right place, and a bonus for the exact order.'],
  ];
  return (
    <Card style={{ gap: space(3.5) }}>
      {rows.map(([icon, color, title, body]) => (
        <Row key={title} gap={3} style={{ alignItems: 'flex-start' }}>
          <Ionicons name={icon} size={18} color={color} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Strong>{title}</Strong>
            <P muted style={{ fontSize: 14 }}>{body}</P>
          </View>
        </Row>
      ))}
    </Card>
  );
}

/**
 * One section = one compact card. A bar of segments shows every question; pick an answer and it slides
 * on to the next one you haven't answered. When everything's picked the card folds into a
 * one-line-per-pick summary (tap to change). No endless scrolling.
 */
function Stepper({ questions, picks, render }: { questions: QuestionRow[]; picks: PickRow[]; render: (q: QuestionRow, onPicked: () => void) => React.ReactNode }) {
  const live = questions.filter((q) => q.status !== 'void');
  const answered = (q: QuestionRow) => picks.filter((p) => p.question_id === q.id).length >= q.picks_allowed;
  const firstOpen = Math.max(0, live.findIndex((q) => !answered(q)));
  const allPicked = live.length > 0 && live.every(answered);
  const [step, setStep] = useState(firstOpen);
  const [editing, setEditing] = useState(!allPicked);
  const x = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useRef(false);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // picks arrive after the first render: start on the first unanswered question (until you tap around)
  useEffect(() => {
    if (touched.current) return;
    setStep(firstOpen);
    setEditing(!allPicked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picks.length]);

  // slide the current question out, the next one in from the side you're heading to
  const go = (to: number) => {
    touched.current = true;
    if (to === step || to < 0 || to >= live.length) return;
    const dir = to > step ? 1 : -1;
    Animated.parallel([
      Animated.timing(x, { toValue: -dir * 60, duration: 130, easing: Easing.in(Easing.quad), useNativeDriver: native }),
      Animated.timing(fade, { toValue: 0, duration: 130, useNativeDriver: native }),
    ]).start(() => {
      setStep(to);
      x.setValue(dir * 60);
      Animated.parallel([
        Animated.timing(x, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: native }),
      ]).start();
    });
  };
  // swipe left / right between questions
  const goRef = useRef(go);
  goRef.current = go;
  const stepRef = useRef(step);
  stepRef.current = step;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => x.setValue(g.dx * 0.35),
    onPanResponderRelease: (_, g) => {
      if (g.dx < -50) goRef.current(stepRef.current + 1);
      else if (g.dx > 50) goRef.current(stepRef.current - 1);
      else Animated.spring(x, { toValue: 0, useNativeDriver: native }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: native }).start(),
  }), [x]);
  const onPicked = (index: number) => () => {
    touched.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const after = live.findIndex((q, i) => i > index && !answered(q));
      const any = live.findIndex((q, i) => i !== index && !answered(q));
      const next = after >= 0 ? after : any;
      if (next >= 0) go(next);
      else setEditing(false);
    }, 420);
  };

  if (!editing && allPicked) {
    return (
      <Card onPress={() => { touched.current = true; setEditing(true); setStep(0); }} style={{ gap: space(2), padding: space(4) }}>
        {live.map((q) => {
          const mine = picks.filter((p) => p.question_id === q.id).sort((a, b) => a.slot - b.slot);
          const label = mine.map((p) => q.options.find((o) => o.id === p.option_id)?.label ?? '').join(' · ');
          return (
            <Row key={q.id} gap={2}>
              <Ionicons name="checkmark-circle" size={16} color={c.good} />
              <P muted style={{ fontSize: 13, width: 96 }} numberOfLines={1}>{STEP_LABEL[q.kind] ?? 'Pick'}</P>
              <Strong style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>{label}</Strong>
              {mine.some((p) => p.is_push) ? <Ionicons name="flash" size={14} color={c.push} /> : null}
            </Row>
          );
        })}
        <P faint style={{ fontSize: 12, textAlign: 'right' }}>Tap to change</P>
      </Card>
    );
  }

  const q = live[Math.min(step, live.length - 1)];
  if (!q) return null;
  return (
    <Card style={{ gap: 0, padding: 0, overflow: 'hidden' }}>
      {/* one segment per question: green = picked, purple = your Push Lap, outlined = where you are */}
      <View style={{ paddingHorizontal: space(4), paddingTop: space(3.5), gap: space(2) }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Mono size={11.5} color={c.muted}>{(STEP_LABEL[q.kind] ?? 'Pick').toUpperCase()}</Mono>
          <Mono size={11.5} color={c.faint}>{step + 1}/{live.length}</Mono>
        </Row>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {live.map((qq, i) => {
            const push = picks.some((p) => p.question_id === qq.id && p.is_push);
            const bg = push ? c.push : answered(qq) ? c.good : c.borderStrong;
            return (
              <Pressable key={qq.id} accessibilityRole="tab" accessibilityLabel={`${i + 1}. ${STEP_LABEL[qq.kind] ?? ''}`} accessibilityState={{ selected: i === step }} onPress={() => go(i)} hitSlop={{ top: 10, bottom: 10 }} style={{ flex: 1, paddingVertical: 4 }}>
                <View style={{ height: i === step ? 6 : 4, marginTop: i === step ? 0 : 1, borderRadius: 3, backgroundColor: bg, borderWidth: i === step ? 1 : 0, borderColor: c.text }} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <Animated.View {...swipe.panHandlers} style={{ opacity: fade, transform: [{ translateX: x }] }}>{render(q, onPicked(step))}</Animated.View>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space(4), paddingBottom: space(3) }}>
        <Pressable onPress={() => go(step - 1)} disabled={step === 0} hitSlop={8} style={{ opacity: step === 0 ? 0.3 : 1 }}>
          <Row gap={1}><Ionicons name="chevron-back" size={14} color={c.muted} /><P muted style={{ fontSize: 12.5 }}>Back</P></Row>
        </Pressable>
        <P faint style={{ fontSize: 12 }}>Swipe or tap a bar</P>
        {allPicked ? (
          <Pressable onPress={() => { touched.current = true; setEditing(false); }} hitSlop={8}><Row gap={1}><P style={{ fontSize: 12.5, color: c.good }}>Done</P><Ionicons name="checkmark" size={14} color={c.good} /></Row></Pressable>
        ) : (
          <Pressable onPress={() => go(step + 1)} disabled={step >= live.length - 1} hitSlop={8} style={{ opacity: step >= live.length - 1 ? 0.3 : 1 }}>
            <Row gap={1}><P muted style={{ fontSize: 12.5 }}>Next</P><Ionicons name="chevron-forward" size={14} color={c.muted} /></Row>
          </Pressable>
        )}
      </Row>
    </Card>
  );
}

interface BlockProps {
  weekendId: string;
  q: QuestionRow;
  picks: PickRow[];
  pushHere?: string;
  locked: boolean;
  results: boolean;
  split?: { option_id: string; picks: number }[];
  groupPicks: PickRow[];
  names: Map<string, string>;
  breakdown: Breakdown[];
  onPicked?: () => void;
}

function QuestionBlock({ weekendId, q, picks, pushHere, locked, results, split, groupPicks, names, breakdown, onPicked }: BlockProps) {
  const submit = useSubmitPick(weekendId);
  const clear = useClearPick(weekendId);
  const entries = useEntries(weekendId);
  const pick = picks[0];
  const isPush = picks.some((p) => p.is_push);
  const voided = results && q.status === 'void';
  const total = (split ?? []).reduce((a, b) => a + Number(b.picks), 0);
  const points = breakdown.reduce((n, b) => n + b.points, 0) + (results && q.ordered && breakdown.length === q.picks_allowed && breakdown.every((b) => q.correct_option_ids[(b.slot ?? 0) - 1] === b.optionId) ? q.order_bonus : 0);
  const pickedOption = q.options.find((o) => o.id === pick?.option_id);
  const busy = submit.isPending || clear.isPending;

  function choose(o: OptionRow, slot = 1) {
    if (locked) return;
    buzz();
    const current = picks.find((p) => p.slot === slot);
    if (current?.option_id === o.id && q.picks_allowed === 1) { clear.mutate({ questionId: q.id, slot }); return; }
    submit.mutate({ questionId: q.id, optionId: o.id, isPush: q.picks_allowed === 1 && isPush, slot, sessionId: q.session_id });
    const filled = new Set([...picks.filter((p) => p.option_id !== o.id).map((p) => p.slot), slot]);
    if (filled.size >= q.picks_allowed) onPicked?.();
  }

  const state = (o: OptionRow): OptState => {
    const count = Number(split?.find((x) => x.option_id === o.id)?.picks ?? 0);
    return {
      chosen: picks.some((p) => p.option_id === o.id),
      right: results && q.correct_option_ids.includes(o.id),
      pct: total ? Math.round((count / total) * 100) : 0,
      who: groupPicks.filter((p) => p.option_id === o.id).map((p) => names.get(p.user_id)).filter(Boolean) as string[],
    };
  };
  const teamOf = (o: OptionRow) => entries.data?.get(o.key)?.team;
  const teamIdOf = (o: OptionRow) => entries.data?.get(o.key)?.teamId;
  const yesNo = q.options.length === 2 && q.options.some((o) => o.key === 'yes');
  const duel = q.options.length === 2 && !yesNo;

  return (
    <View style={{ padding: space(4), gap: space(3), opacity: voided ? 0.55 : 1, borderTopWidth: 0 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={3}>
        <View style={{ flex: 1, gap: 2 }}>
          <Strong style={{ fontSize: 15.5 }}>{q.prompt}</Strong>
          {q.kind === 'podium' && !locked ? <P faint style={{ fontSize: 12.5 }}>{q.slot_bonus ? `+${(q.options[0]?.points ?? 0) + q.slot_bonus} right place · +${q.options[0]?.points} on the podium, wrong place · +${q.order_bonus} all three exact` : `+${q.options[0]?.points} per driver on the podium · +${q.order_bonus} for the exact order`}</P> : null}
          {q.multi_correct && q.kind !== 'podium' && !locked ? <P faint style={{ fontSize: 12.5 }}>Pick one. Right if they’re out, and more than one can be.</P> : null}
        </View>
        {isPush ? <Pill label="Push Lap" icon="flash" color={c.push} solid /> : null}
        {results && breakdown.length ? <PointsBadge points={points} sendIt={breakdown.some((b) => b.correct && b.share <= 0.25)} /> : null}
      </Row>
      {voided ? <P muted style={{ fontSize: 13 }}>Void: {q.void_reason ?? 'it didn’t happen'}. No points either way{isPush ? '; your Push Lap is refunded' : ''}.</P> : null}
      {results && breakdown.some((b) => b.void) && !voided ? <P muted style={{ fontSize: 13 }}>Your driver didn’t take part, so this pick doesn’t count{isPush ? ' and your Push Lap is refunded' : ''}.</P> : null}

      {q.kind === 'podium' ? (
        <PodiumPicker q={q} picks={picks} locked={locked} results={results} breakdown={breakdown} teamOf={teamOf} teamIdOf={teamIdOf} state={state} onChoose={choose} onClear={(slot) => clear.mutate({ questionId: q.id, slot })} />
      ) : yesNo || duel ? (
        <Row gap={2} style={{ alignItems: 'stretch' }}>
          {q.options.map((o, i) => (
            <React.Fragment key={o.id}>
              {duel && i === 1 ? <View style={{ justifyContent: 'center' }}><Text style={{ fontFamily: font.displayHeavy, color: c.faint, fontSize: 14 }}>VS</Text></View> : null}
              <BigTile o={o} sub={duel ? teamOf(o) : undefined} {...state(o)} locked={locked} showSplit={locked && total > 0} onPress={() => choose(o)} />
            </React.Fragment>
          ))}
        </Row>
      ) : isDriverList(q) && !locked && !pick ? (
        <DriverPicker options={q.options} teamOf={teamOf} teamIdOf={teamIdOf} busy={busy} onChoose={(o) => choose(o)} />
      ) : isDriverList(q) && !locked && pick ? (
        <ChosenDriver label={pickedOption?.label ?? ''} teamId={pickedOption ? teamIdOf(pickedOption) : undefined} sub={pickedOption ? teamOf(pickedOption) : undefined} points={pickedOption?.points} onChange={() => clear.mutate({ questionId: q.id, slot: 1 })} />
      ) : isDriverList(q) ? (
        <LockedDriverList q={q} state={state} showSplit={total > 0} picks={picks} teamIdOf={teamIdOf} />
      ) : (
        <View style={{ gap: space(2) }}>
          {q.options.map((o) => <OptionRowView key={o.id} o={o} {...state(o)} locked={locked} showSplit={locked && total > 0} onPress={() => choose(o)} />)}
        </View>
      )}

      {!locked && pick && q.pushable ? (
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }} gap={2}>
          <Row gap={1.5}>
            <Ionicons name={busy ? 'ellipsis-horizontal-circle' : 'checkmark-circle'} size={16} color={busy ? c.muted : c.good} />
            <P style={{ fontSize: 13, color: busy ? c.muted : c.good }}>{busy ? 'Saving…' : isPush ? `Push Lap · ×2–3, −${Math.max(5, pickedOption?.push_penalty ?? 5)} if wrong` : 'Pick saved'}</P>
          </Row>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPush ? 'Take your Push Lap off this pick' : 'Put your Push Lap on this pick'}
            hitSlop={8}
            onPress={() => { buzz(true); submit.mutate({ questionId: q.id, optionId: pick.option_id, isPush: !isPush, slot: 1, sessionId: q.session_id }); }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: isPush ? c.push : c.borderStrong, backgroundColor: isPush ? c.pushSoft : 'transparent', opacity: pressed ? 0.7 : 1 })}
          >
            <Ionicons name="flash" size={12} color={isPush ? c.push : c.muted} />
            <Text style={{ fontFamily: font.bodySemi, fontSize: 12, color: isPush ? c.push : c.muted }}>{isPush ? 'Pushing' : pushHere ? 'Move Push Lap here' : 'Push Lap'}</Text>
          </Pressable>
        </Row>
      ) : !locked && pick ? (
        <Row gap={1.5}>
          <Ionicons name={busy ? 'ellipsis-horizontal-circle' : 'checkmark-circle'} size={16} color={busy ? c.muted : c.good} />
          <P style={{ fontSize: 13, color: busy ? c.muted : c.good }}>{busy ? 'Saving…' : q.picks_allowed > 1 ? `${picks.length} of ${q.picks_allowed} saved` : 'Pick saved'}</P>
        </Row>
      ) : null}
      {results && breakdown.some((b) => b.correct && b.share <= 0.25) ? (
        <Row gap={1.5}>
          <Ionicons name="flash" size={14} color={c.push} />
          <P style={{ color: c.push, fontSize: 13 }}>Send It. Only {Math.max(1, Math.round(Math.min(...breakdown.filter((b) => b.correct).map((b) => b.share)) * 100))}% picked this.</P>
        </Row>
      ) : null}
      {q.admin_confirm_only && !locked ? <P faint style={{ fontSize: 12 }}>Settled from F1's own announcement after the race.</P> : null}
      <ErrorText error={submit.error ?? clear.error} />
    </View>
  );
}

function ChosenDriver({ label, teamId, sub, points, onChange }: { label: string; teamId?: string; sub?: string; points?: number; onChange: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', backgroundColor: c.primarySoft, borderRadius: radius.md, borderWidth: 2, borderColor: c.primary, paddingHorizontal: space(3), paddingVertical: space(3) }} gap={2}>
      <View style={{ flex: 1 }}>
        <DriverTag name={label} teamId={teamId} team={[sub, points ? `+${points}` : null].filter(Boolean).join(' · ')} size="lg" />
      </View>
      <Pressable onPress={onChange} hitSlop={8} accessibilityRole="button" accessibilityLabel="Change this pick">
        <P style={{ fontSize: 13, color: c.muted, textDecorationLine: 'underline' }}>Change</P>
      </Pressable>
    </Row>
  );
}

/** P1 · P2 · P3: tap a step, type a driver. Picking a driver already on the podium moves them. */
function PodiumPicker({ q, picks, locked, results, teamOf, teamIdOf, state, onChoose, onClear, breakdown }: {
  q: QuestionRow; picks: PickRow[]; locked: boolean; results: boolean; breakdown?: Breakdown[]; teamOf: (o: OptionRow) => string | undefined; teamIdOf: (o: OptionRow) => string | undefined;
  state: (o: OptionRow) => OptState; onChoose: (o: OptionRow, slot: number) => void; onClear: (slot: number) => void;
}) {
  const firstEmpty = [1, 2, 3].find((s) => !picks.some((p) => p.slot === s)) ?? 1;
  const [slot, setSlot] = useState(firstEmpty);
  useEffect(() => { setSlot(firstEmpty); }, [firstEmpty]);
  const medal = [c.gold, c.silver, c.bronze];
  const heights = [72, 58, 48];
  return (
    <View style={{ gap: space(3) }}>
      <Row gap={2} style={{ alignItems: 'flex-end' }}>
        {[2, 1, 3].map((s) => {
          const p = picks.find((x) => x.slot === s);
          const o = q.options.find((x) => x.id === p?.option_id);
          const right = results && !!o && q.correct_option_ids[s - 1] === o.id;
          const onPodium = results && !!o && q.correct_option_ids.includes(o.id);
          const on = !locked && slot === s;
          return (
            <Pressable key={s} accessibilityRole="button" accessibilityLabel={`P${s}${o ? `: ${o.label}` : ', empty'}`} onPress={() => (locked ? null : setSlot(s))} style={{ flex: 1, gap: 4 }}>
              <View style={{ alignItems: 'center' }}>
                <Mono size={16} color={o ? c.text : c.faint}>{o ? driverCode(o.label) : on ? '···' : '-'}</Mono>
                <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 11, color: c.faint }}>{o?.label ?? ' '}</Text>
              </View>
              {o ? <View style={{ height: 3, backgroundColor: teamColor(teamIdOf(o)) }} /> : null}
              <View style={{ height: heights[s - 1], borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm, borderWidth: on ? 2 : 1, borderColor: right ? c.good : onPodium ? c.gold : on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: font.displayHeavy, fontSize: 24, color: medal[s - 1] }}>P{s}</Text>
                {right ? <Ionicons name="checkmark-circle" size={14} color={c.good} /> : null}
              </View>
              {!locked && o ? (
                <Pressable onPress={() => onClear(s)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Clear P${s}`}>
                  <P faint style={{ fontSize: 11.5, textAlign: 'center' }}>clear</P>
                </Pressable>
              ) : null}
            </Pressable>
          );
        })}
      </Row>
      {!locked ? (
        <View style={{ gap: space(1.5) }}>
          <Label>Choose P{slot}</Label>
          <DriverPicker key={slot} options={q.options} teamOf={teamOf} teamIdOf={teamIdOf} busy={false} onChoose={(o) => onChoose(o, slot)} />
        </View>
      ) : results ? (
        <View style={{ gap: space(2) }}>
          <P muted style={{ fontSize: 13 }}>Podium: {q.correct_option_ids.map((id, i) => `P${i + 1} ${q.options.find((o) => o.id === id)?.label ?? ''}`).join(' · ')}</P>
          {breakdown?.length ? <PodiumWhy q={q} breakdown={breakdown} /> : null}
        </View>
      ) : (
        <LockedDriverList q={q} state={state} showSplit picks={picks} teamIdOf={teamIdOf} />
      )}
    </View>
  );
}

/**
 * "How you scored" on the podium, one tap open: each of your three picks (right place, on the
 * podium in another place, or not on it), what it earned, and the exact-order bonus.
 */
export function PodiumWhy({ q, breakdown }: { q: QuestionRow; breakdown: Breakdown[] }) {
  const [open, setOpen] = useState(false);
  const base = q.options[0]?.points ?? 0;
  const slotBonus = q.slot_bonus ?? 0;
  const label = (id: string) => q.options.find((o) => o.id === id)?.label ?? '?';
  const mine = [...breakdown].filter((b) => b.slot).sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
  const exact = mine.length === q.picks_allowed && mine.every((b) => q.correct_option_ids[(b.slot ?? 0) - 1] === b.optionId && !b.void);
  const boosted = mine.some((b) => b.correct && b.points > base + (b.slotBonus ?? 0));
  const rows = mine.map((b) => {
    const at = q.correct_option_ids.indexOf(b.optionId) + 1;
    const what = b.void ? 'didn’t take part, doesn’t count' : at === b.slot ? 'right driver, right place' : at > 0 ? `on the podium, but finished P${at}` : 'not on the podium';
    const tone = b.void ? c.faint : at === b.slot ? c.good : at > 0 ? c.gold : c.bad;
    return { key: `${b.slot}`, text: `P${b.slot} ${label(b.optionId)}: ${what}`, pts: b.points, tone };
  });
  return (
    <View style={{ gap: space(1.5) }}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel="How you scored on the podium" hitSlop={6}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', opacity: pressed ? 0.7 : 1 })}>
        <Ionicons name="information-circle-outline" size={15} color={c.primary} />
        <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: c.primary }}>How you scored</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={c.primary} />
      </Pressable>
      {open ? (
        <View style={{ gap: 6, padding: space(3), borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          {rows.map((r) => (
            <Row key={r.key} gap={2} style={{ justifyContent: 'space-between' }}>
              <Row gap={2} style={{ flex: 1 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: r.tone }} />
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: c.text }}>{r.text}</Text>
              </Row>
              <Mono size={13} color={r.pts > 0 ? c.good : c.faint}>{r.pts > 0 ? `+${r.pts}` : r.pts}</Mono>
            </Row>
          ))}
          <Row gap={2} style={{ justifyContent: 'space-between' }}>
            <Row gap={2} style={{ flex: 1 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: exact ? c.good : c.border }} />
              <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: c.text }}>All three in the exact order{exact ? '' : ': not this time'}</Text>
            </Row>
            <Mono size={13} color={exact ? c.good : c.faint}>{exact ? `+${q.order_bonus}` : '0'}</Mono>
          </Row>
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 2 }} />
          <Text style={{ fontFamily: font.body, fontSize: 12, color: c.muted }}>
            {slotBonus
              ? `Right driver, right place: ${base + slotBonus} pts. On the podium, wrong place: ${base}. Not on it: 0. All three exact: +${q.order_bonus} more.`
              : `This race: ${base} pts for each driver on the podium, whatever the place, and +${q.order_bonus} for all three in the exact order. From next season the right place scores extra.`}
            {boosted ? ' Picks few people made score more (Bold Call).' : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** After Parc Fermé: the drivers people actually picked, most-picked first, with the split. */
function LockedDriverList({ q, state, showSplit, picks, teamIdOf }: { q: QuestionRow; state: (o: OptionRow) => OptState; showSplit: boolean; picks: PickRow[]; teamIdOf: (o: OptionRow) => string | undefined }) {
  const rows = q.options.map((o) => ({ o, s: state(o) })).filter((r) => r.s.pct > 0 || r.s.chosen || r.s.right).sort((a, b) => Number(b.s.right) - Number(a.s.right) || b.s.pct - a.s.pct);
  if (!rows.length) return <P muted style={{ fontSize: 13 }}>{picks.length ? 'Your pick is locked in.' : 'You didn’t pick this one.'}</P>;
  return (
    <View style={{ gap: space(2) }}>
      {rows.slice(0, 8).map(({ o, s }) => <OptionRowView key={o.id} o={o} {...s} teamId={teamIdOf(o) ?? null} locked showSplit={showSplit} compact onPress={() => {}} />)}
    </View>
  );
}

interface OptState { chosen: boolean; right: boolean; pct: number; who: string[] }

function BigTile({ o, sub, chosen, right, pct, who, locked, showSplit, onPress }: OptState & { o: OptionRow; sub?: string; locked: boolean; showSplit: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen, disabled: locked }}
      onPress={onPress}
      style={({ pressed }) => [{ flex: 1, minHeight: 84, borderRadius: radius.md, borderWidth: chosen || right ? 2 : 1, borderColor: right ? c.good : chosen ? c.primary : c.border, backgroundColor: chosen && !locked ? c.primarySoft : c.surfaceAlt, padding: space(3), justifyContent: 'space-between', overflow: 'hidden' }, pressed && !locked && { opacity: 0.85 }]}
    >
      {showSplit ? <View style={{ position: 'absolute', left: 0, bottom: 0, right: 0, height: `${pct}%`, backgroundColor: right ? c.goodSoft : chosen ? c.primarySoft : 'rgba(240,241,245,0.06)' }} /> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Ionicons name={right || chosen ? 'checkmark-circle' : 'radio-button-off'} size={18} color={right ? c.good : chosen ? c.primary : c.faint} />
        <Mono size={12.5} color={c.muted}>{showSplit ? `${pct}%` : `+${o.points}`}</Mono>
      </Row>
      <View>
        <Text numberOfLines={2} style={{ fontFamily: font.displayHeavy, fontSize: 26, lineHeight: 28, color: c.text, textTransform: 'uppercase' }}>{o.label}</Text>
        {sub ? <P muted numberOfLines={1} style={{ fontSize: 12 }}>{sub}</P> : null}
        {who.length ? <P muted numberOfLines={1} style={{ fontSize: 12 }}>{who.join(', ')}</P> : null}
      </View>
    </Pressable>
  );
}

function OptionRowView({ o, chosen, right, pct, who, locked, showSplit, compact, teamId, onPress }: OptState & { o: OptionRow; locked: boolean; showSplit: boolean; compact?: boolean; teamId?: string | null; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen, disabled: locked }}
      onPress={onPress}
      style={({ pressed }) => [{ borderRadius: radius.md, borderWidth: chosen || right ? 2 : 1, borderColor: right ? c.good : chosen ? c.primary : c.border, backgroundColor: chosen && !locked ? c.primarySoft : c.surfaceAlt, overflow: 'hidden' }, pressed && !locked && { opacity: 0.85 }]}
    >
      {showSplit ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: right ? c.goodSoft : chosen ? c.primarySoft : 'rgba(240,241,245,0.06)' }} /> : null}
      <Row style={{ paddingHorizontal: space(3), paddingVertical: compact ? space(2.25) : space(3), justifyContent: 'space-between' }}>
        <Row gap={2.5} style={{ flex: 1 }}>
          <Ionicons name={right || chosen ? 'checkmark-circle' : 'radio-button-off'} size={18} color={right ? c.good : chosen ? c.primary : c.faint} />
          <View style={{ flex: 1 }}>
            {teamId !== undefined ? <DriverTag name={o.label} teamId={teamId ?? undefined} size="sm" /> : <P numberOfLines={1} style={compact ? { fontSize: 14 } : undefined}>{o.label}</P>}
            {who.length ? <P muted numberOfLines={2} style={{ fontSize: 12 }}>{who.join(', ')}</P> : null}
          </View>
        </Row>
        <Mono size={12.5} color={c.muted}>{showSplit ? `${pct}%` : `+${o.points}`}</Mono>
      </Row>
    </Pressable>
  );
}


/** Your result for the section; after the race, the shareable weekend recap. */
function SectionResult({ score, all, session, weekend, questions, everythingRevealed }: { score: ScoreRow; all: ScoreRow[]; session: SessionRow; weekend: Weekend; questions: QuestionRow[]; everythingRevealed: boolean }) {
  const rows = all.filter((r) => r.session_id === session.id).sort((a, b) => b.points - a.points);
  const rank = rows.findIndex((r) => r.user_id === score.user_id) + 1;
  const live = score.breakdown.filter((b) => !b.void);
  const best = useMemo(() => [...live].filter((b) => b.correct).sort((a, b) => a.share - b.share || b.points - a.points)[0], [live]);
  const { profile } = useAuth();
  const career = useCareer(score.user_id);
  const q = best && questions.find((x) => x.id === best.questionId);
  const o = q?.options.find((x) => x.id === best.optionId);
  if (session.kind !== 'race' || !everythingRevealed) {
    return (
      <Card tone={score.points > 0 ? 'good' : undefined} style={{ gap: space(1.5) }}>
        <Row style={{ justifyContent: 'space-between' }}><Label color={c.good}>{sectionLabel(session.kind)} result</Label>{resultsFinal(session, Date.now()) ? null : <Tag label="Provisional" color={c.gold} />}</Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 34, color: c.text }}>{score.points > 0 ? '+' : ''}{score.points} pts</Text>
          <P muted>#{rank} of {rows.length}</P>
        </Row>
        <P muted style={{ fontSize: 13 }}>{score.correct} of {live.length} picks right{score.bold_correct ? ` · ${score.bold_correct} Send It${score.bold_correct > 1 ? 's' : ''}` : ''}</P>
      </Card>
    );
  }
  // the race closes the weekend: total up every section for the recap
  const mine = all.filter((r) => r.user_id === score.user_id);
  const total = mine.reduce((n, r) => n + r.points, 0);
  const perUser = new Map<string, number>();
  for (const r of all) perUser.set(r.user_id, (perUser.get(r.user_id) ?? 0) + r.points);
  const ranked = [...perUser.entries()].sort((a, b) => b[1] - a[1]);
  const allLive = mine.flatMap((r) => r.breakdown.filter((b) => !b.void));
  return (
    <Receipt
      showTitle={weekend.name}
      total={total}
      rank={ranked.findIndex(([u]) => u === score.user_id) + 1}
      of={ranked.length}
      correct={allLive.filter((b) => b.correct).length}
      picks={allLive.length}
      perfect={allLive.length >= 5 && allLive.every((b) => b.correct)}
      exactPodium={score.exact_podiums > 0}
      best={q && o ? { prompt: q.prompt, answer: o.label, share: best!.share, points: best!.points } : null}
      driver={profile ? { name: profile.display_name, info: career.info, streak: career.streak.current } : undefined}
    />
  );
}
