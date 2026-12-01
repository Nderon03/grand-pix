import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCalendar, useCurrentSeason, useNextSeason, useMyGroups, useMySeasonPicks, useSeasonQuestions, useSeasonSplit, useStandings, useSubmitSeasonPick } from '@/lib/data';
import { Card, Chip, Disclaimer, Empty, ErrorText, Label, LoadError, Loading, Mono, P, Pill, Row, Screen, SectionHeader, Segmented, Strong, Tag } from '@/components/ui';
import { DriverPicker } from '@/components/DriverPicker';
import { LightsCelebration } from '@/components/StartLights';
import { useConfirm } from '@/components/Confirm';
import { TimingTower } from '@/components/Broadcast';
import { countdown, earlyBonus, when } from '@/lib/format';
import type { Season, SeasonOption, SeasonPick, SeasonQuestion, Weekend } from '@/lib/types';
import { day } from '@/lib/format';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';
import { Flag } from '@/components/Flag';
import { countryOf } from '@/lib/flags';

export default function SeasonScreen() {
  const current = useCurrentSeason();
  const next = useNextSeason();
  const [which, setWhich] = useState<'current' | 'next'>('current');
  const season = which === 'next' && next.data ? { ...next, data: next.data } : current;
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
  const opensLater = list.length > 0 && Date.parse(list[0].opens_at) > now;
  return (
    <Screen refreshControl={<RefreshControl refreshing={qs.isRefetching} onRefresh={() => { qs.refetch(); mine.refetch(); }} tintColor={c.primary} />}>
      {next.data && current.data ? (
        <Segmented<'current' | 'next'> value={which} onChange={setWhich} options={[{ value: 'current', label: `${current.data.name} season` }, { value: 'next', label: `${next.data.name} season` }]} />
      ) : null}
      <Calendar season={season.data} now={now} />
      <View style={{ gap: space(2) }}>
        <Label color={c.gold}>{season.data.name} season</Label>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 36, lineHeight: 38, color: c.text, textTransform: 'uppercase' }}>Season picks</Text>
        {opensLater ? (
          <P muted style={{ fontSize: 14 }}>Opens {when(list[0].opens_at)}, once the {season.data.name} entry list is confirmed. Pick once — it’s final — before the first race on {day(list[0].locks_at)}.</P>
        ) : list.length && !locked ? (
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

      {opensLater ? (
        <Card style={{ gap: space(2) }}>
          <Label>What you’ll call</Label>
          {list.map((q) => <Row key={q.id} gap={2}><Ionicons name="trophy-outline" size={15} color={c.gold} /><Strong style={{ fontSize: 15 }}>{q.prompt}</Strong></Row>)}
        </Card>
      ) : list.map((q) => <SeasonQuestionCard key={q.id} q={q} pick={mine.data?.find((p) => p.question_id === q.id)} seasonId={season.data!.id} now={now} league={league} />)}

      {which === 'current' ? <Standings seasonId={season.data.id} league={league} /> : null}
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
      {rows.length ? <TimingTower rows={rows} me={userId} /> : null}
    </View>
  );
}

/** Every round of the season: done, this week, or coming up — with its dates. */
function Calendar({ season, now }: { season: Season; now: number }) {
  const cal = useCalendar(season.id);
  const rounds = cal.data ?? [];
  if (!rounds.length) return null;
  const nextUp = rounds.find((w) => w.sessions.some((s) => Date.parse(s.ends_at) > now));
  const state = (w: Weekend) => (w.status === 'settled' || w.sessions.every((s) => Date.parse(s.ends_at) <= now) ? 'done' : w === nextUp ? 'next' : 'later');
  const known = rounds.length;
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title={`${season.name} calendar`} action={<Mono size={11.5} color={c.faint}>{known} ROUND{known === 1 ? '' : 'S'} LISTED</Mono>} />
      <View style={{ backgroundColor: '#07080B', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
        {rounds.map((w, i) => {
          const st = state(w);
          const first = w.sessions[0]?.scheduled_start;
          const last = w.sessions[w.sessions.length - 1]?.scheduled_start;
          return (
            <Pressable key={w.id} disabled={w.status === 'draft'} onPress={() => router.push(`/weekend/${w.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(3), paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: c.border, backgroundColor: st === 'next' ? 'rgba(232,65,44,0.10)' : 'transparent', opacity: st === 'done' ? 0.6 : 1 }}>
              <Mono size={14} color={st === 'next' ? c.primary : c.muted} style={{ width: 30 }}>{`R${String(w.round).padStart(2, '0')}`}</Mono>
              {countryOf(w.name) ? <Flag country={countryOf(w.name)!} width={24} /> : <View style={{ width: 24 }} />}
              <View style={{ flex: 1 }}>
                <Strong numberOfLines={1} style={{ fontSize: 14.5 }}>{w.name}</Strong>
                <P faint style={{ fontSize: 12 }}>{first ? `${day(first)}${last && last !== first ? ` – ${day(last)}` : ''}` : ''}{w.sprint ? ' · Sprint weekend' : ''}</P>
              </View>
              {st === 'next' ? <Tag label={w.status === 'draft' ? 'Card soon' : 'This week'} color={c.primary} /> : st === 'done' ? <Ionicons name="flag" size={15} color={c.muted} /> : null}
            </Pressable>
          );
        })}
      </View>
      <P faint style={{ fontSize: 12.5 }}>Every round’s card opens on the Monday of race week. The rest of the calendar fills in here as soon as it’s published.</P>
    </View>
  );
}
