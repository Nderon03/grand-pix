import React, { useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useCurrentSeason, useGroup, useGroupProgress, useMyConfirmations, useStandings, useMyGroups, useMyPicks, useMySeasonPicks,
  useQuestions, useReveals, useSeasonQuestions, useWeekends,
} from '@/lib/data';
import { Intro } from '@/components/Intro';
import { supabase } from '@/lib/supabase';
import { q } from '@/lib/api';
import { Avatar, Button, Card, Disclaimer, Display, Empty, Input, Label, LoadError, Loading, P, Pill, ProgressBar, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { countdown, countdownParts, day, earlyBonus, when } from '@/lib/format';
import { nextLock, sectionLabel, sectionProgress } from '@/lib/weekend';
import type { Weekend } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, sectionColor, space } from '@/theme/tokens';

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

  return (
    <Screen refreshControl={<RefreshControl refreshing={weekends.isRefetching} onRefresh={() => { weekends.refetch(); }} tintColor={c.primary} />}>
      {profile && profile.name_set === false ? <PickName /> : <Welcome seasonId={season.data?.id} />}
      <Intro />
      <SeasonPicksPromo seasonId={season.data?.id} now={now} />

      {!next && !finished.length ? (
        <Empty icon="flag-outline" title="No race weekends yet" body="The next Weekend Card shows up here on the Monday of race week. Meanwhile, make your season picks." />
      ) : null}

      {next ? <NextUp weekend={next} now={now} /> : null}

      {later.length ? (
        <View style={{ gap: space(3) }}>
          <SectionHeader title="Also open" />
          {later.map((w) => <WeekendRow key={w.id} weekend={w} subtitle={`Parc Fermé in ${countdown(nextLock(w, now)!.locks_at, now)}`} right={<Ionicons name="chevron-forward" size={18} color={c.faint} />} />)}
        </View>
      ) : null}

      {finished.length ? (
        <View style={{ gap: space(3) }}>
          <SectionHeader title="Results" />
          {finished.map((w) => {
            const settledSessions = w.sessions.filter((s) => s.status === 'settled');
            const hidden = spoilerFree && settledSessions.some((s) => !reveals.data?.has(s.id));
            const sub = !settledSessions.length ? 'Picks locked — see how your group picked' : hidden ? 'Spoiler Shield on — tap to reveal' : w.status === 'settled' ? 'Final results' : 'Results coming in';
            return <WeekendRow key={w.id} weekend={w} subtitle={sub} right={<Ionicons name={hidden ? 'eye-off-outline' : settledSessions.length ? 'flag' : 'lock-closed'} size={18} color={hidden ? c.muted : c.text} />} />;
          })}
        </View>
      ) : null}
      <Disclaimer />
    </Screen>
  );
}

/** The next race weekend as a poster: which section locks next, a big countdown, your progress, friends. */
function NextUp({ weekend, now }: { weekend: Weekend; now: number }) {
  const questions = useQuestions(weekend.id);
  const picks = useMyPicks(weekend.id);
  const confirmed = useMyConfirmations(weekend.id, weekend.sessions.map((s) => s.id));
  const groups = useMyGroups();
  const firstGroup = groups.data?.[0];
  const lock = nextLock(weekend, now)!;
  const friends = useGroupProgress(firstGroup?.id, lock.id);
  const members = useGroup(firstGroup?.id);
  const qs = questions.data ?? [];
  const mine = picks.data ?? [];
  const color = sectionColor[lock.kind];
  const nameOf = (uid: string) => members.data?.members.find((m) => m.user_id === uid)?.profiles?.display_name ?? '?';
  const readyFriends = (friends.data ?? []).filter((f) => f.confirmed);
  const p = sectionProgress(qs, mine, lock.id);
  return (
    <Card stripe={color} onPress={() => router.push(`/weekend/${weekend.id}`)} style={{ gap: space(4), paddingVertical: space(5) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label color={c.primary}>Round {weekend.round}{weekend.sprint ? ' · Sprint weekend' : ''}</Label>
        <Label>{day(weekend.sessions[0]?.scheduled_start ?? lock.scheduled_start)} – {day(weekend.sessions[weekend.sessions.length - 1]?.scheduled_start ?? lock.scheduled_start)}</Label>
      </Row>
      <Display numberOfLines={2}>{weekend.name}</Display>

      <View style={{ gap: space(1.5) }}>
        <Label color={color}>{sectionLabel(lock.kind)} · Parc Fermé in</Label>
        <Row gap={2}>
          {countdownParts(lock.locks_at, now).map(([label, n]) => (
            <View key={label} style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingVertical: space(2.5), alignItems: 'center' }}>
              <Text style={{ fontFamily: font.displayHeavy, fontSize: 34, lineHeight: 36, color: c.text }}>{String(n).padStart(2, '0')}</Text>
              <Label style={{ fontSize: 10 }}>{label}</Label>
            </View>
          ))}
        </Row>
        <P muted style={{ fontSize: 13 }}>{when(lock.scheduled_start)}</P>
      </View>

      {/* every section at a glance */}
      <Row gap={2} style={{ flexWrap: 'wrap' }}>
        {weekend.sessions.filter((s) => !s.cancelled).map((s) => {
          const sp = sectionProgress(qs, mine, s.id);
          const locked = Date.parse(s.locks_at) <= now;
          const ok = confirmed.data?.has(s.id);
          return (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: `${sectionColor[s.kind]}66`, backgroundColor: c.surfaceAlt }}>
              <Ionicons name={locked ? 'lock-closed' : ok ? 'checkmark-done' : sp.push ? 'flash' : 'ellipse-outline'} size={12} color={locked ? c.muted : ok ? c.good : sp.push ? c.push : c.faint} />
              <Text style={{ fontFamily: font.bodySemi, fontSize: 12, color: c.text }}>{sectionLabel(s.kind)}</Text>
              {!locked && sp.needed ? <Text style={{ fontFamily: font.body, fontSize: 11.5, color: c.faint }}>{sp.made}/{sp.needed}</Text> : null}
            </View>
          );
        })}
      </Row>

      {p.needed ? <ProgressBar value={p.made / p.needed} color={p.done ? c.good : color} /> : null}

      {firstGroup && readyFriends.length ? (
        <Row gap={2}>
          <Row gap={0}>
            {readyFriends.slice(0, 5).map((f, i) => <View key={f.user_id} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={nameOf(f.user_id)} size={26} /></View>)}
          </Row>
          <P muted style={{ fontSize: 13, flex: 1 }}>{readyFriends.length} in {firstGroup.name} {readyFriends.length === 1 ? 'is' : 'are'} on the grid for {sectionLabel(lock.kind)}</P>
        </Row>
      ) : null}

      <Button title={!p.made ? `Make your ${sectionLabel(lock.kind)} picks` : !p.done ? 'Finish your picks' : confirmed.data?.has(lock.id) ? 'Review your card' : 'Confirm your picks'} icon="arrow-forward" onPress={() => router.push(`/weekend/${weekend.id}`)} />
    </Card>
  );
}

/** Season picks: open before the season, final once made. The multiplier ticks down as testing goes on. */
function SeasonPicksPromo({ seasonId, now }: { seasonId?: string; now: number }) {
  const qs = useSeasonQuestions(seasonId);
  const mine = useMySeasonPicks(seasonId);
  const open = (qs.data ?? []).filter((q) => Date.parse(q.opens_at) <= now && Date.parse(q.locks_at) > now);
  if (!open.length) return null;
  const done = open.filter((q) => mine.data?.some((p) => p.question_id === q.id)).length;
  if (done === open.length) return null;
  const bonus = earlyBonus(open[0].opens_at, open[0].locks_at, now);
  return (
    <Card tone="gold" onPress={() => router.push('/season')} style={{ gap: space(2) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={2}><Ionicons name="trophy" size={16} color={c.gold} /><Label color={c.gold}>Season picks</Label></Row>
        <Pill label={`×${bonus.toFixed(2)} now`} icon="trending-down" color={c.gold} />
      </Row>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 26, color: c.text, textTransform: 'uppercase' }}>Who’s your champion?</Text>
      <P muted style={{ fontSize: 13.5 }}>{done ? `${done} of ${open.length} made. ` : ''}Pick once — it’s final. The earlier you call it, the more it pays. Closes at the first race ({countdown(open[0].locks_at, now)}).</P>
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
      <Avatar name={profile.display_name} size={46} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 24, color: c.text }} numberOfLines={1}>Welcome back, {profile.display_name}</Text>
        <Row gap={2} style={{ flexWrap: 'wrap' }}>
          {rank ? <Pill label={`P${rank} of ${board.data!.length}`} icon="podium-outline" color={c.gold} /> : null}
          {me ? <Pill label={`${me.points} pts`} icon="speedometer-outline" color={c.primary} /> : null}
        </Row>
      </View>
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
    <Card tone="gold" style={{ gap: space(3) }}>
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

function WeekendRow({ weekend, subtitle, right }: { weekend: Weekend; subtitle: string; right?: React.ReactNode }) {
  const race = weekend.sessions.find((s) => s.kind === 'race');
  return (
    <Card stripe={c.primary} onPress={() => router.push(`/weekend/${weekend.id}`)} style={{ paddingVertical: space(3.5) }}>
      <Row style={{ justifyContent: 'space-between' }} gap={3}>
        <View style={{ flex: 1, gap: 2 }}>
          <Label color={c.primary}>Round {weekend.round}{race ? ` · ${day(race.scheduled_start)}` : ''}</Label>
          <Strong style={{ fontSize: 16 }}>{weekend.name}</Strong>
          <P muted style={{ fontSize: 13 }}>{subtitle}</P>
        </View>
        {right}
      </Row>
    </Card>
  );
}
