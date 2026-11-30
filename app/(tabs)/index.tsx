import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useCurrentSeason, useGroupProgress, useMyConfirmations, useMyGroups, useMyPicks, useMySeasonPicks, useQuestions, useReveals,
  useSeasonQuestions, useStandings, useWeekends,
} from '@/lib/data';
import { Intro } from '@/components/Intro';
import { OutsideLinePromo } from '@/components/OutsideLinePromo';
import { LapBar, RaceControl, SessionClock } from '@/components/Broadcast';
import { supabase } from '@/lib/supabase';
import { q } from '@/lib/api';
import { Avatar, Button, Card, Chequer, Disclaimer, Display, Empty, Input, Label, LoadError, Loading, Mono, P, ProgressBar, Row, Screen, SectionHeader, Strong, Tag } from '@/components/ui';
import { countdown, day, earlyBonus } from '@/lib/format';
import { SECTION_SHORT, nextLock, raceControlMessages, sectionLabel, sectionProgress, sectorState } from '@/lib/weekend';
import type { Weekend } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, sectionColor, space } from '@/theme/tokens';

export default function Home() {
  const season = useCurrentSeason();
  const weekends = useWeekends(season.data?.id);
  const reveals = useReveals();
  const { profile } = useAuth();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (season.isLoading || (season.data && weekends.isLoading)) return <Loading />;
  if (season.isError || weekends.isError) return <LoadError error={season.error ?? weekends.error} onRetry={() => { season.refetch(); weekends.refetch(); }} />;

  const all = weekends.data ?? [];
  const open = all.filter((w) => w.status === 'published' && nextLock(w, now));
  const [next, ...later] = open;
  const finished = all.filter((w) => !open.includes(w) && w.sessions.some((s) => Date.parse(s.locks_at) <= now)).reverse().slice(0, 10);
  const spoilerFree = profile?.spoiler_free !== false;
  const unrevealed = all.flatMap((w) => w.sessions).filter((s) => s.status === 'settled' && spoilerFree && !reveals.data?.has(s.id)).length;

  return (
    <Screen refreshControl={<RefreshControl refreshing={weekends.isRefetching} onRefresh={() => { weekends.refetch(); }} tintColor={c.primary} />}>
      {profile && profile.name_set === false ? <PickName /> : <Welcome seasonId={season.data?.id} />}
      <Intro />
      <Feed weekend={next} seasonId={season.data?.id} unrevealed={unrevealed} now={now} />

      {!next && !finished.length ? (
        <Empty icon="flag-outline" title="No race weekends yet" body="The next Weekend Card shows up here on the Monday of race week. Meanwhile, make your season picks." />
      ) : null}

      {next ? <NextUp weekend={next} now={now} /> : null}
      <SeasonPicksPromo seasonId={season.data?.id} now={now} />
      <OutsideLinePromo />

      {later.length ? (
        <View style={{ gap: space(3) }}>
          <SectionHeader title="Also open" />
          {later.map((w) => <WeekendRow key={w.id} weekend={w} subtitle={`Parc Fermé in ${countdown(nextLock(w, now)!.locks_at, now)}`} icon="chevron-forward" />)}
        </View>
      ) : null}

      {finished.length ? (
        <View style={{ gap: space(3) }}>
          <SectionHeader title="Classification" />
          {finished.map((w) => {
            const settledSessions = w.sessions.filter((s) => s.status === 'settled');
            const hidden = spoilerFree && settledSessions.some((s) => !reveals.data?.has(s.id));
            const sub = !settledSessions.length ? 'Parc Fermé — see how your group picked' : hidden ? 'Spoiler Shield on — tap to reveal' : w.status === 'settled' ? 'Final classification' : 'Results coming in';
            return <WeekendRow key={w.id} weekend={w} subtitle={sub} icon={hidden ? 'eye-off-outline' : settledSessions.length ? 'flag' : 'lock-closed'} />;
          })}
        </View>
      ) : null}
      <Disclaimer />
    </Screen>
  );
}

/** Race Control: what needs doing, in the race director's voice. Status only — never a result. */
function Feed({ weekend, seasonId, unrevealed, now }: { weekend?: Weekend; seasonId?: string; unrevealed: number; now: number }) {
  const questions = useQuestions(weekend?.id);
  const picks = useMyPicks(weekend?.id);
  const confirmed = useMyConfirmations(weekend?.id, weekend?.sessions.map((s) => s.id) ?? []);
  const groups = useMyGroups();
  const lock = weekend ? nextLock(weekend, now) : undefined;
  const friends = useGroupProgress(groups.data?.[0]?.id, lock?.id);
  const sq = useSeasonQuestions(seasonId);
  const sp = useMySeasonPicks(seasonId);
  const openSeason = (sq.data ?? []).filter((x) => Date.parse(x.opens_at) <= now && Date.parse(x.locks_at) > now);
  const messages = raceControlMessages({
    weekend,
    questions: questions.data ?? [],
    picks: picks.data ?? [],
    confirmed: confirmed.data ?? new Set(),
    friendsReady: (friends.data ?? []).filter((f) => f.confirmed).length,
    groupName: groups.data?.[0]?.name,
    seasonOpen: openSeason.length ? { locksAt: openSeason[0].locks_at, left: openSeason.filter((x) => !sp.data?.some((p) => p.question_id === x.id)).length } : undefined,
    resultsIn: unrevealed,
    now,
  });
  return <RaceControl messages={messages} />;
}

/** The next race weekend, broadcast-style: round tag, a live session clock, your weekend as a lap. */
function NextUp({ weekend, now }: { weekend: Weekend; now: number }) {
  const questions = useQuestions(weekend.id);
  const picks = useMyPicks(weekend.id);
  const confirmed = useMyConfirmations(weekend.id, weekend.sessions.map((s) => s.id));
  const qs = questions.data ?? [];
  const mine = picks.data ?? [];
  const lock = nextLock(weekend, now)!;
  const p = sectionProgress(qs, mine, lock.id);
  const live = weekend.sessions.filter((s) => !s.cancelled);
  return (
    <Card style={{ gap: space(4), padding: 0 }}>
      <View style={{ padding: space(4), paddingBottom: 0, gap: space(3) }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={2}>
            <Tag label={`R${String(weekend.round).padStart(2, '0')}`} color={c.primary} />
            {weekend.sprint ? <Tag label="Sprint weekend" color={sectionColor.sprint} solid={false} /> : null}
          </Row>
          <Mono size={12} color={c.faint}>{day(live[0]?.scheduled_start ?? lock.scheduled_start).toUpperCase()} – {day(live[live.length - 1]?.scheduled_start ?? lock.scheduled_start).toUpperCase()}</Mono>
        </Row>
        <Display numberOfLines={2}>{weekend.name}</Display>
        <Chequer width={120} cell={5} />
      </View>
      <View style={{ paddingHorizontal: space(4), gap: space(4) }}>
        <SessionClock target={lock.locks_at} label={sectionLabel(lock.kind)} color={sectionColor[lock.kind]} />
        <View style={{ gap: space(2) }}>
          <Label>Your weekend lap</Label>
          <LapBar
            sectors={live.map((s) => {
              const sp = sectionProgress(qs, mine, s.id);
              const st = sectorState(s, qs, mine, confirmed.data ?? new Set(), now);
              return { id: s.id, label: sectionLabel(s.kind), short: SECTION_SHORT[s.kind], state: st, sub: st === 'locked' ? 'LOCKED' : st === 'settled' ? 'RESULTS' : `${sp.made}/${sp.needed}` };
            })}
            onSelect={(id) => router.push(`/weekend/${weekend.id}?section=${live.find((s) => s.id === id)?.kind}`)}
          />
        </View>
      </View>
      <View style={{ paddingHorizontal: space(4), paddingBottom: space(4) }}>
        <Button
          title={!p.made ? `Make your ${sectionLabel(lock.kind)} picks` : !p.done ? 'Finish your picks' : confirmed.data?.has(lock.id) ? 'Review your card' : 'Confirm — go green'}
          icon="arrow-forward"
          onPress={() => router.push(`/weekend/${weekend.id}`)}
        />
      </View>
    </Card>
  );
}

/** Season picks: the multiplier drains like a fuel load as the first race gets closer. */
function SeasonPicksPromo({ seasonId, now }: { seasonId?: string; now: number }) {
  const qs = useSeasonQuestions(seasonId);
  const mine = useMySeasonPicks(seasonId);
  const open = (qs.data ?? []).filter((q) => Date.parse(q.opens_at) <= now && Date.parse(q.locks_at) > now);
  if (!open.length) return null;
  const done = open.filter((q) => mine.data?.some((p) => p.question_id === q.id)).length;
  if (done === open.length) return null;
  const bonus = earlyBonus(open[0].opens_at, open[0].locks_at, now);
  return (
    <Card onPress={() => router.push('/season')} stripe={c.gold} style={{ gap: space(2.5) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Tag label="Championship picks" color={c.gold} />
        <Mono size={22} color={c.gold}>×{bonus.toFixed(2)}</Mono>
      </Row>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 24, color: c.text, textTransform: 'uppercase' }}>Who takes the title?</Text>
      <View style={{ gap: 4 }}>
        <ProgressBar value={(bonus - 1) / 0.5} color={c.gold} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Label style={{ fontSize: 10 }}>Early-call bonus draining</Label>
          <Mono size={11} color={c.faint}>CLOSES {countdown(open[0].locks_at, now).toUpperCase()}</Mono>
        </Row>
      </View>
      <P muted style={{ fontSize: 13.5 }}>{done ? `${done} of ${open.length} locked in. ` : ''}Pick once — it’s final.</P>
    </Card>
  );
}

function Welcome({ seasonId }: { seasonId?: string }) {
  const { profile, userId } = useAuth();
  const board = useStandings(seasonId, null, 'global');
  if (!profile) return null;
  const rank = (board.data ?? []).findIndex((r) => r.user_id === userId) + 1;
  const me = board.data?.find((r) => r.user_id === userId);
  return (
    <Row gap={3}>
      <Avatar name={profile.display_name} size={44} />
      <View style={{ flex: 1 }}>
        <Label>Driver</Label>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, color: c.text, textTransform: 'uppercase' }} numberOfLines={1}>{profile.display_name}</Text>
      </View>
      <Pressable onPress={() => router.push('/season')} style={{ alignItems: 'flex-end' }} accessibilityRole="button" accessibilityLabel="Championship standings">
        <Mono size={22} color={rank === 1 ? c.gold : c.text}>{rank ? `P${rank}` : 'P–'}</Mono>
        <Mono size={11} color={c.faint}>{me ? `${me.points} PTS` : 'NO POINTS YET'}</Mono>
      </Pressable>
    </Row>
  );
}

/** First visit: names come from email addresses — ask once for a proper one. */
function PickName() {
  const { profile, refreshProfile, userId } = useAuth();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(n: string) {
    setBusy(true);
    await q(supabase.from('profiles').update({ display_name: n.trim() || profile!.display_name, name_set: true }).eq('id', userId!)).catch(() => {});
    setBusy(false);
    refreshProfile();
  }
  return (
    <Card stripe={c.gold} style={{ gap: space(3) }}>
      <Row gap={2}><Ionicons name="radio-outline" size={18} color={c.gold} /><Label color={c.gold}>Team radio</Label></Row>
      <Strong style={{ fontSize: 17 }}>What should your group call you?</Strong>
      <Input value={name} onChangeText={setName} placeholder={profile?.display_name} maxLength={30} onSubmitEditing={() => save(name)} />
      <Row gap={2}>
        <View style={{ flex: 1 }}><Button title="Save" onPress={() => save(name)} loading={busy} disabled={!name.trim()} /></View>
        <Button variant="ghost" title={`Keep “${profile?.display_name}”`} small onPress={() => save('')} />
      </Row>
    </Card>
  );
}

function WeekendRow({ weekend, subtitle, icon }: { weekend: Weekend; subtitle: string; icon: React.ComponentProps<typeof Ionicons>['name'] }) {
  const race = weekend.sessions.find((s) => s.kind === 'race');
  return (
    <Card onPress={() => router.push(`/weekend/${weekend.id}`)} style={{ padding: 0 }}>
      <Row gap={0} style={{ alignItems: 'stretch' }}>
        <View style={{ width: 54, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceAlt, borderRightWidth: 1, borderRightColor: c.border }}>
          <Label style={{ fontSize: 9 }}>Round</Label>
          <Mono size={18}>{String(weekend.round).padStart(2, '0')}</Mono>
        </View>
        <View style={{ flex: 1, paddingHorizontal: space(3.5), paddingVertical: space(3), gap: 1 }}>
          <Strong style={{ fontSize: 16 }} numberOfLines={1}>{weekend.name}</Strong>
          <P muted style={{ fontSize: 12.5 }} numberOfLines={1}>{race ? `${day(race.scheduled_start)} · ` : ''}{subtitle}</P>
        </View>
        <View style={{ justifyContent: 'center', paddingRight: space(3.5) }}>
          <Ionicons name={icon} size={18} color={c.muted} />
        </View>
      </Row>
    </Card>
  );
}

