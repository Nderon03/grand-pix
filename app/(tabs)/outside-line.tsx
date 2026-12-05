/**
 * OUTSIDE LINE — the daily F1 trivia lap. Five corners, one go at each. Name an answer nobody else
 * will: the rarer it is, the more it scores and the bigger the moment on the straight.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, RefreshControl, Share, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeButton, WithHome } from '@/components/HomeButton';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Chip, Disclaimer, Empty, ErrorText, Label, LoadError, Loading, Mono, P, Row, Screen, SectionHeader, Strong, Tag } from '@/components/ui';
import { TimingTower } from '@/components/Broadcast';
import { useConfirm } from '@/components/Confirm';
import { useMyGroups } from '@/lib/data';
import { useAuth } from '@/providers/AuthProvider';
import { CarSplash } from '@/outsideline/CarSplash';
import { TIER_LABEL, rarity, search, shareText, tierFor } from '@/outsideline/logic';
import { useOLAll, useOLEntities, useOLResults, useOLSubmit, useOLToday, useOLWeek, type Corner, type SubmitResult, type Today } from '@/outsideline/api';
import { c, font, radius, space } from '@/theme/tokens';

const DIFF_COLOR = { easy: c.good, medium: c.caution, hard: c.primary } as const;
const KIND_LABEL = { driver: 'Drivers', team: 'Teams', circuit: 'Circuits' } as const;
const buzz = (strong = false) => {
  if (Platform.OS !== 'web') (strong ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.selectionAsync()).catch(() => {});
};

/** Colour of a corner on the lap map, like a sector time. */
function cornerColor(cn: Corner): string {
  if (!cn.mine) return c.raised;
  if (!cn.mine.correct) return '#3A3B47';
  const r = rarity(cn.mine.points, cn.final);
  return r >= 0.5 ? c.push : r >= 0.25 ? c.good : c.caution;
}

export default function OutsideLine() {
  const today = useOLToday();
  const insets = useSafeAreaInsets();
  const [last, setLast] = useState<{ corner: Corner; result: SubmitResult } | null>(null);
  const [view, setView] = useState<number | null>(null);
  if (today.isLoading) return <WithHome><Loading /></WithHome>;
  if (today.isError || !today.data) return <WithHome><LoadError error={today.error} onRetry={() => today.refetch()} /></WithHome>;
  const t = today.data;
  if (!t.corners.length) return <WithHome><Screen><Empty icon="git-branch-outline" title="No lap yet" body="Today’s OUTSIDE LINE is being set up. Check back in a minute." /></Screen></WithHome>;
  const next = t.corners.find((x) => !x.mine);
  const showing = view !== null ? t.corners.find((x) => x.corner === view) : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <Screen refreshControl={<RefreshControl refreshing={today.isRefetching} onRefresh={() => { today.refetch(); }} tintColor={c.primary} />}>
        <View style={{ gap: space(1.5) }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row style={{ alignItems: 'center' }}><HomeButton /><Tag label="Daily lap" color={c.push} /></Row>
            <Mono size={12} color={c.faint}>{t.day} · {t.players} ON TRACK</Mono>
          </Row>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 40, lineHeight: 42, color: c.text, letterSpacing: -0.5 }}>OUTSIDE <Text style={{ color: c.push }}>LINE</Text></Text>
          <P muted style={{ fontSize: 14 }}>Five corners. Name an answer nobody else will. The rarer it is, the more it’s worth. The Final Corner pays double.</P>
        </View>

        <LapMap corners={t.corners} current={last ? last.corner.corner : showing?.corner ?? next?.corner} onPick={(n) => { setLast(null); setView(t.corners.find((x) => x.corner === n)?.mine ? n : null); }} />

        {last ? (
          <Reveal day={t.day} corner={last.corner} result={last.result} onNext={() => { setLast(null); setView(null); }} hasNext={!!t.corners.find((x) => !x.mine && x.corner !== last.corner.corner)} />
        ) : showing?.mine ? (
          <Answered day={t.day} corner={showing} onBack={() => setView(null)} />
        ) : next ? (
          <Ask key={next.corner} corner={next} onAnswered={(result) => setLast({ corner: next, result })} />
        ) : (
          <LapDone today={t} />
        )}
        <WeekTable />
        <Disclaimer />
      </Screen>
    </View>
  );
}

/** The day as a lap: five corners on a line, each coloured once you've taken it. */
function LapMap({ corners, current, onPick }: { corners: Corner[]; current?: number; onPick: (corner: number) => void }) {
  return (
    <View style={{ paddingVertical: space(2) }}>
      <View style={{ position: 'absolute', left: 18, right: 18, top: space(2) + 17, height: 3, backgroundColor: c.surfaceAlt }} />
      <Row style={{ justifyContent: 'space-between' }}>
        {corners.map((cn) => {
          const on = cn.corner === current;
          const col = cornerColor(cn);
          return (
            <Pressable key={cn.corner} onPress={() => onPick(cn.corner)} accessibilityRole="button" accessibilityLabel={`Corner ${cn.corner}${cn.mine ? ', answered' : ''}`} style={{ alignItems: 'center', gap: 4, flex: 1, minWidth: 0 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: col, borderWidth: on ? 3 : 0, borderColor: c.text }}>
                <Mono size={13} color={cn.mine && cornerColor(cn) !== '#3A3B47' ? c.bg : c.text}>{cn.final ? 'FC' : `T${cn.corner}`}</Mono>
              </View>
              <Mono size={10.5} color={cn.mine ? (cn.mine.correct ? c.text : c.faint) : c.faint}>{cn.mine ? (cn.mine.correct ? `+${cn.mine.points}` : '-') : cn.difficulty.toUpperCase()}</Mono>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}

function Ask({ corner, onAnswered }: { corner: Corner; onAnswered: (r: SubmitResult) => void }) {
  const entities = useOLEntities();
  const submit = useOLSubmit();
  const ask = useConfirm();
  const [text, setText] = useState('');
  const hits = useMemo(() => search(entities.data ?? [], corner.kind, text), [entities.data, corner.kind, text]);
  const go = (answer: string | null) => {
    buzz();
    submit.mutate({ corner: corner.corner, answer }, { onSuccess: (r) => { buzz(r.correct); onAnswered(r); } });
  };
  return (
    <Card stripe={DIFF_COLOR[corner.difficulty]} style={{ gap: space(3) }}>
      <Row gap={2} style={{ flexWrap: 'wrap' }}>
        <Tag label={corner.final ? 'Final corner · ×2' : `Turn ${corner.corner}`} color={corner.final ? c.push : c.primary} />
        <Tag label={corner.difficulty} color={DIFF_COLOR[corner.difficulty]} solid={false} />
        <Tag label={KIND_LABEL[corner.kind]} color={c.muted} solid={false} />
      </Row>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 21, lineHeight: 26, color: c.text }}>{corner.prompt}</Text>
      <Mono size={12} color={c.faint}>{corner.pool} ACCEPTED ANSWERS · ONE GO</Mono>
      <TextInput
        value={text}
        onChangeText={setText}
        autoFocus={Platform.OS === 'web'}
        placeholder={`Type a ${corner.kind}…`}
        placeholderTextColor={c.faint}
        autoCorrect={false}
        autoCapitalize="words"
        editable={!submit.isPending}
        accessibilityLabel="Your answer"
        style={{ fontFamily: font.bodySemi, fontSize: 18, color: c.text, backgroundColor: c.panel, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, paddingHorizontal: space(3.5), paddingVertical: space(3) }}
      />
      {hits.length ? (
        <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
          {hits.map((e, i) => (
            <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`Answer ${e.name}`} onPress={() => go(e.id)} disabled={submit.isPending} style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(3.5), paddingVertical: space(3), backgroundColor: pressed ? c.raised : c.surface, borderTopWidth: i ? 1 : 0, borderTopColor: c.border })}>
              <Strong>{e.name}</Strong>
              <Ionicons name="arrow-forward" size={16} color={c.muted} />
            </Pressable>
          ))}
        </View>
      ) : text.trim().length >= 3 ? <P faint style={{ fontSize: 13 }}>No match yet. Keep typing.</P> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <P faint style={{ fontSize: 12.5, flex: 1 }}>Tap a name to send it. You get one go.</P>
        <Pressable
          hitSlop={8}
          onPress={async () => { if (await ask({ title: 'Pass this corner?', message: 'You’ll score nothing here and can’t come back to it.', confirmLabel: 'Pass', danger: true })) go(null); }}
        >
          <P style={{ fontSize: 13, color: c.muted, textDecorationLine: 'underline' }}>Pass</P>
        </Pressable>
      </Row>
      <ErrorText error={submit.error} />
    </Card>
  );
}

/** The moment on the straight, then how your answer compares. */
function Reveal({ day, corner, result, onNext, hasNext }: { day: string; corner: Corner; result: SubmitResult; onNext: () => void; hasNext: boolean }) {
  const tier = tierFor(result.correct, rarity(result.points, corner.final));
  const [done, setDone] = useState(false);
  return (
    <View style={{ gap: space(3) }}>
      <CarSplash tier={tier} label={TIER_LABEL[tier]} points={result.correct ? result.points : null} onDone={() => setDone(true)} />
      <Card style={{ gap: space(3), opacity: done ? 1 : 0.4 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={2}>
          <View style={{ flex: 1 }}>
            <Label>{corner.final ? 'Final corner' : `Turn ${corner.corner}`} · your answer</Label>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 24, color: result.correct ? c.text : c.muted, textTransform: 'uppercase' }}>{result.name ?? 'Passed'}</Text>
          </View>
          <Mono size={24} color={result.correct ? (rarity(result.points, corner.final) >= 0.5 ? c.push : c.good) : c.faint}>{result.correct ? `+${result.points}` : '0'}</Mono>
        </Row>
        <P muted style={{ fontSize: 13.5 }}>
          {result.correct
            ? `${Math.max(1, Math.round((result.share ?? 0) * 100))}% said it${result.provisional ? ' so far. Points settle as more people play' : ''}.`
            : result.example ? `Not this time. One that works: ${result.example}.` : 'Not this time.'}
        </P>
        <TopAnswers top={result.top} mine={result.name} />
        <AllAnswers day={day} corner={corner.corner} pool={result.pool} mine={result.name} />
      </Card>
      <Button title={hasNext ? 'Next corner' : 'See your lap'} icon="arrow-forward" onPress={onNext} />
    </View>
  );
}

function Answered({ day, corner, onBack }: { day: string; corner: Corner; onBack: () => void }) {
  const m = corner.mine!;
  return (
    <Card style={{ gap: space(3) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Tag label={corner.final ? 'Final corner' : `Turn ${corner.corner}`} color={c.muted} solid={false} />
        <Pressable onPress={onBack} hitSlop={8}><P muted style={{ fontSize: 13 }}>Back to the lap</P></Pressable>
      </Row>
      <Strong style={{ fontSize: 17 }}>{corner.prompt}</Strong>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, color: m.correct ? c.text : c.muted, textTransform: 'uppercase', flex: 1 }}>{m.name ?? 'Passed'}</Text>
        <Mono size={20} color={m.correct ? c.good : c.faint}>{m.correct ? `+${m.points}` : '0'}</Mono>
      </Row>
      <AllAnswers day={day} corner={corner.corner} pool={corner.pool} mine={m.name} />
    </Card>
  );
}

function TopAnswers({ top, mine }: { top: { name: string; share: number }[]; mine: string | null }) {
  if (!top.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Label>Most said</Label>
      {top.map((x) => (
        <View key={x.name} style={{ backgroundColor: c.panel, borderRadius: radius.sm, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(x.share * 100)}%`, backgroundColor: x.name === mine ? c.push : 'rgba(240,241,245,0.16)', opacity: x.name === mine ? 0.45 : 1 }} />
          <Row style={{ justifyContent: 'space-between', paddingHorizontal: space(3), paddingVertical: space(2) }}>
            <P style={{ fontSize: 14, fontFamily: x.name === mine ? font.bodySemi : font.body }}>{x.name}{x.name === mine ? ' · you' : ''}</P>
            <Mono size={12} color={c.muted}>{Math.round(x.share * 100)}%</Mono>
          </Row>
        </View>
      ))}
    </View>
  );
}

/** Every accepted answer, grouped: most said · found by a few · nobody said. */
function AllAnswers({ day, corner, pool, mine }: { day: string; corner: number; pool: number; mine: string | null }) {
  const [open, setOpen] = useState(false);
  const all = useOLAll(day, open ? corner : null);
  const groups = useMemo(() => {
    const rows = all.data ?? [];
    return [
      { title: 'Most said', rows: rows.filter((r) => r.share >= 0.1) },
      { title: 'Found by a few', rows: rows.filter((r) => r.count > 0 && r.share < 0.1) },
      { title: 'Nobody said', rows: rows.filter((r) => r.count === 0) },
    ].filter((g) => g.rows.length);
  }, [all.data]);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button"><P style={{ fontSize: 13.5, color: c.primary }}>See all {pool} accepted answers</P></Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(6,6,9,0.85)', justifyContent: 'flex-end' }}>
          <View style={{ maxHeight: '80%', backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space(5), gap: space(3) }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: font.display, fontSize: 20, color: c.text }}>EVERY ANSWER</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={c.text} /></Pressable>
            </Row>
            {all.isLoading ? <Loading /> : (
              <Screen padded={false}>
                {groups.map((g) => (
                  <View key={g.title} style={{ gap: 6, marginBottom: space(3) }}>
                    <Label color={g.title === 'Nobody said' ? c.push : c.muted}>{g.title}</Label>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {g.rows.map((r) => (
                        <View key={r.name} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.sm, borderWidth: 1, borderColor: r.name === mine ? c.push : c.border, backgroundColor: c.surfaceAlt }}>
                          <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: c.text }}>{r.name}</Text>
                          {r.count ? <Mono size={11} color={c.faint}>{r.count}</Mono> : null}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </Screen>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

function LapDone({ today }: { today: Today }) {
  const results = useOLResults(true);
  const total = today.corners.reduce((n, x) => n + (x.mine?.points ?? 0), 0);
  const r = results.data;
  const text = shareText(today.day, today.corners.map((x) => ({ correct: !!x.mine?.correct, points: x.mine?.points ?? 0 })), total);
  async function share() {
    if (Platform.OS === 'web') {
      const nav = navigator as Navigator & { share?: (d: object) => Promise<void> };
      if (nav.share) await nav.share({ text }).catch(() => {});
      else await nav.clipboard?.writeText(text);
      return;
    }
    await Share.share({ message: text });
  }
  return (
    <Card stripe={c.push} style={{ gap: space(3) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Tag label="Lap complete" color={c.push} />
        {r?.streak ? <Mono size={12} color={c.gold}>{r.streak}-DAY STREAK</Mono> : null}
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Label>Today</Label>
          <Mono size={40}>{total}</Mono>
        </View>
        {r?.rank ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Mono size={28} color={r.rank === 1 ? c.gold : c.text}>P{r.rank}</Mono>
            <Mono size={11} color={c.faint}>OF {r.players} · BEAT {r.players > 1 ? Math.round((r.beaten / (r.players - 1)) * 100) : 0}%</Mono>
          </View>
        ) : null}
      </Row>
      <Text style={{ fontFamily: font.mono, fontSize: 22, letterSpacing: 4 }}>{text.split('\n')[1].split(' ')[0]}</Text>
      <P muted style={{ fontSize: 13 }}>Points settle as more people play and are final at midnight (UTC). New lap tomorrow.</P>
      <Button title="Share my lap" icon="share-outline" variant="secondary" onPress={share} />
    </Card>
  );
}

/** The weekly championship: your best five days of seven. */
function WeekTable() {
  const groups = useMyGroups();
  const { userId } = useAuth();
  const [league, setLeague] = useState('global');
  useEffect(() => {
    if (groups.data?.length && league === 'global') setLeague(groups.data[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.data?.length]);
  const week = useOLWeek(league);
  const rows = (week.data?.leaders ?? []).map((l) => ({ user_id: l.user_id, display_name: l.name, username: l.username, points: l.total, correct: l.days, bold_correct: 0, exact_podiums: 0, weekends: 0 }));
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="This week" action={<Mono size={11} color={c.faint}>BEST 5 OF 7 DAYS</Mono>} />
      {(groups.data?.length ?? 0) > 0 ? (
        <Row style={{ flexWrap: 'wrap' }}>
          {groups.data!.map((g) => <Chip key={g.id} label={g.name} icon="people" active={league === g.id} onPress={() => setLeague(g.id)} />)}
          <Chip label="Everyone" icon="globe-outline" active={league === 'global'} onPress={() => setLeague('global')} />
        </Row>
      ) : null}
      {rows.length ? <TimingTower rows={rows} me={userId} limit={10} sub={(r) => `${r.correct} day${r.correct === 1 ? '' : 's'} this week`} /> : <P muted style={{ fontSize: 13.5 }}>Nobody’s on the board yet this week.</P>}
    </View>
  );
}
