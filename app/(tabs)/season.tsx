import React, { useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCurrentSeason, useMyGroups, useMySeasonPicks, useSeasonQuestions, useSeasonSplit, useStandings, useSubmitSeasonPick } from '@/lib/data';
import { Card, Chip, Disclaimer, Empty, ErrorText, Label, LoadError, Loading, P, Pill, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { DriverPicker } from '@/components/DriverPicker';
import { LightsCelebration } from '@/components/StartLights';
import { useConfirm } from '@/components/Confirm';
import { StandingRow } from '@/components/StandingRow';
import { countdown, earlyBonus, when } from '@/lib/format';
import type { SeasonOption, SeasonPick, SeasonQuestion } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

export default function SeasonScreen() {
  const season = useCurrentSeason();
  const qs = useSeasonQuestions(season.data?.id);
  const mine = useMySeasonPicks(season.data?.id);
  const groups = useMyGroups();
  const [league, setLeague] = useState('global');
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (groups.data?.length && league === 'global') setLeague(groups.data[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.data?.length]);

  if (season.isLoading || qs.isLoading) return <Loading />;
  if (season.isError || qs.isError) return <LoadError error={season.error ?? qs.error} onRetry={() => { season.refetch(); qs.refetch(); }} />;
  if (!season.data) return <Screen><Empty icon="trophy-outline" title="No season yet" body="Season picks open before the first race." /></Screen>;

  const list = qs.data ?? [];
  const locked = list.length > 0 && Date.parse(list[0].locks_at) <= now;
  return (
    <Screen refreshControl={<RefreshControl refreshing={qs.isRefetching} onRefresh={() => { qs.refetch(); mine.refetch(); }} tintColor={c.primary} />}>
      <View style={{ gap: space(2) }}>
        <Label color={c.gold}>{season.data.name} season</Label>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 36, lineHeight: 38, color: c.text, textTransform: 'uppercase' }}>Season picks</Text>
        {list.length && !locked ? (
          <P muted style={{ fontSize: 14 }}>Pick once — <Strong style={{ fontSize: 14 }}>it’s final</Strong>. The earlier you call it, the more it pays (up to ×1.5). Closes when the first race starts, {when(list[0].locks_at)}.</P>
        ) : locked ? (
          <P muted style={{ fontSize: 14 }}>Locked at the first race. Settled after the final round.</P>
        ) : null}
      </View>

      {list.length === 0 ? <Empty icon="trophy-outline" title="Season picks open soon" body="Drivers’ and Constructors’ Champion picks open before pre-season testing." /> : null}

      {locked && (groups.data?.length ?? 0) > 0 ? (
        <Row style={{ flexWrap: 'wrap' }}>
          {groups.data!.map((g) => <Chip key={g.id} label={g.name} icon="people" active={league === g.id} onPress={() => setLeague(g.id)} />)}
          <Chip label="Everyone" icon="globe-outline" active={league === 'global'} onPress={() => setLeague('global')} />
        </Row>
      ) : null}

      {list.map((q) => <SeasonQuestionCard key={q.id} q={q} pick={mine.data?.find((p) => p.question_id === q.id)} seasonId={season.data!.id} now={now} league={league} />)}

      <Standings seasonId={season.data.id} league={league} />
      <Disclaimer />
    </Screen>
  );
}

function SeasonQuestionCard({ q, pick, seasonId, now, league }: { q: SeasonQuestion; pick?: SeasonPick; seasonId: string; now: number; league: string }) {
  const submit = useSubmitSeasonPick(seasonId);
  const ask = useConfirm();
  const [party, setParty] = useState<SeasonOption | null>(null);
  const open = Date.parse(q.opens_at) <= now && Date.parse(q.locks_at) > now;
  const locked = Date.parse(q.locks_at) <= now;
  const split = useSeasonSplit(q.id, league, locked);
  const chosen = q.options.find((o) => o.id === pick?.option_id);
  const bonus = earlyBonus(q.opens_at, q.locks_at, now);
  const pickedBonus = pick ? earlyBonus(q.opens_at, q.locks_at, Date.parse(pick.picked_at)) : null;
  const drivers = q.kind === 'season_wdc';
  const total = (split.data ?? []).reduce((n, r) => n + Number(r.picks), 0);

  // the one irreversible thing in the app, so it's the one place we ask first
  async function lockIn(o: SeasonOption) {
    const ok = await ask({
      title: `Lock in ${o.label}?`,
      message: `${q.prompt}: ${o.label}. Season picks are final — you can’t change this one. Picked now it’s worth up to ×${bonus.toFixed(2)}.`,
      confirmLabel: 'Lock it in',
      cancelLabel: 'Not yet',
      icon: 'lock-closed',
    });
    if (!ok) return;
    submit.mutate({ questionId: q.id, optionId: o.id }, { onSuccess: () => setParty(o) });
  }

  return (
    <Card tone={chosen ? undefined : open ? 'gold' : undefined} style={{ gap: space(3) }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={2}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, color: c.text, textTransform: 'uppercase' }}>{q.prompt}</Text>
          {open && !chosen ? <P faint style={{ fontSize: 12.5 }}>Up to +{Math.max(...q.options.map((o) => o.points))} · ×{bonus.toFixed(2)} for calling it now · closes in {countdown(q.locks_at, now)}</P> : null}
        </View>
        {chosen ? <Pill label="Final" icon="lock-closed" color={c.gold} solid /> : null}
      </Row>

      {chosen ? (
        <Row style={{ backgroundColor: c.goldSoft, borderRadius: radius.md, borderWidth: 2, borderColor: c.gold, padding: space(3) }} gap={2}>
          <Ionicons name="trophy" size={18} color={c.gold} />
          <View style={{ flex: 1 }}>
            <Strong>{chosen.label}</Strong>
            <P muted style={{ fontSize: 12 }}>Locked in {when(pick!.picked_at)} · ×{pickedBonus!.toFixed(2)} early-call bonus</P>
          </View>
          {q.status === 'settled' ? <Ionicons name={q.correct_option_ids.includes(chosen.id) ? 'checkmark-circle' : 'close-circle'} size={22} color={q.correct_option_ids.includes(chosen.id) ? c.good : c.bad} /> : null}
        </Row>
      ) : open ? (
        drivers ? (
          <DriverPicker options={q.options} teamOf={() => undefined} busy={submit.isPending} onChoose={lockIn} />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {q.options.map((o) => (
              <View key={o.id} style={{ flexBasis: q.options.length > 4 ? '48%' : '100%', flexGrow: 1 }}>
                <Card onPress={() => lockIn(o)} style={{ padding: space(3), gap: 2, backgroundColor: c.surfaceAlt }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Strong numberOfLines={1} style={{ flex: 1 }}>{o.label}</Strong>
                    <P muted style={{ fontSize: 12.5 }}>+{o.points}</P>
                  </Row>
                </Card>
              </View>
            ))}
          </View>
        )
      ) : (
        <P muted style={{ fontSize: 13 }}>{locked ? 'You didn’t make this pick.' : `Opens ${when(q.opens_at)}.`}</P>
      )}

      {locked && total > 0 ? (
        <View style={{ gap: space(1.5) }}>
          <Label>How {league === 'global' ? 'everyone' : 'your group'} picked</Label>
          {(split.data ?? []).sort((a, b) => Number(b.picks) - Number(a.picks)).slice(0, 5).map((r) => {
            const o = q.options.find((x) => x.id === r.option_id);
            const pct = Math.round((Number(r.picks) / total) * 100);
            return (
              <View key={r.option_id} style={{ borderRadius: radius.sm, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
                <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: q.correct_option_ids.includes(r.option_id) ? c.goodSoft : r.option_id === pick?.option_id ? c.goldSoft : 'rgba(240,241,245,0.06)' }} />
                <Row style={{ justifyContent: 'space-between', paddingHorizontal: space(3), paddingVertical: space(2) }}>
                  <P style={{ fontSize: 14 }}>{o?.label}</P>
                  <P muted style={{ fontSize: 12.5 }}>{pct}%</P>
                </Row>
              </View>
            );
          })}
        </View>
      ) : null}
      <ErrorText error={submit.error} />

      <LightsCelebration
        visible={!!party}
        title="Locked in"
        body={party ? `${q.prompt}: ${party.label}. That’s final — see you at the last race.` : undefined}
        primary={{ label: 'Done', onPress: () => setParty(null) }}
        secondary={{ label: 'Back to home', onPress: () => { setParty(null); router.replace('/'); } }}
      />
    </Card>
  );
}

function Standings({ seasonId, league }: { seasonId: string; league: string }) {
  const board = useStandings(seasonId, null, league);
  const { userId } = useAuth();
  const rows = board.data ?? [];
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Championship" />
      {rows.length === 0 ? <P muted style={{ fontSize: 13.5 }}>The table fills in after the first qualifying session is scored.</P> : null}
      {rows.length ? <Card style={{ padding: 0, gap: 0 }}>{rows.slice(0, 25).map((r, i) => <StandingRow key={r.user_id} r={r} pos={i + 1} me={r.user_id === userId} />)}</Card> : null}
    </View>
  );
}
