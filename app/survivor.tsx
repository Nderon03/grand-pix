/**
 * SURVIVOR: pick one driver each race weekend who finishes on the podium. No driver twice a season.
 * Miss and you're out. Last one standing wins.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAllDrivers, useEntries, useFriendships, useNames } from '@/lib/data';
import { useSurvivor, useSurvivorPick } from '@/lib/survivorData';
import { ENTRY_ROUNDS, usedDrivers, type Outcome } from '@/lib/survivor';
import { countdown } from '@/lib/format';
import { Button, Card, Empty, ErrorText, Label, LoadError, Loading, P, Row, Screen, SectionHeader, Segmented, Strong } from '@/components/ui';
import { peek } from '@/components/CardPeek';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

const OUTCOME: Record<Outcome, { icon: string; color: string; label: string }> = {
  survived: { icon: 'checkmark-circle', color: c.good, label: 'Podium' },
  out: { icon: 'close-circle', color: c.bad, label: 'Out' },
  no_pick: { icon: 'remove-circle', color: c.bad, label: 'No pick' },
  saved: { icon: 'medkit', color: c.caution, label: 'Saved (everyone fell)' },
  void: { icon: 'ellipse-outline', color: c.faint, label: 'Didn’t count' },
  pending: { icon: 'time-outline', color: c.muted, label: 'Waiting' },
};

export default function Survivor() {
  const { userId } = useAuth();
  const sv = useSurvivor();
  const act = useSurvivorPick();
  const drivers = useAllDrivers();
  const current = sv.state.current;
  const entries = useEntries(current?.id);
  const friends = useFriendships();
  const [who, setWho] = useState<'everyone' | 'friends'>('everyone');
  // a tap only selects; the pick is saved when you press Confirm right under it
  const [chosen, setChosen] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const ids = sv.state.players.map((p) => p.userId);
  const names = useNames(ids);
  const nameOf = (id: string) => (id === userId ? 'You' : names.data?.find((n) => n.id === id)?.display_name ?? '…');
  const driverName = (id: string | null) => (id ? drivers.data?.find((d) => d.id === id)?.name ?? id : '-');

  const me = sv.state.players.find((p) => p.userId === userId);
  const myPick = current ? sv.picks.find((p) => p.user_id === userId && p.weekend_id === current.id)?.driver_id ?? null : null;
  const used = useMemo(() => (userId ? usedDrivers(userId, sv.weekends, sv.picks, current?.id) : new Set<string>()), [userId, sv.weekends, sv.picks, current?.id]);
  const canPick = !!current && (me ? me.alive : sv.state.entriesOpen);
  const alive = sv.state.players.filter((p) => p.alive).length;
  const circle = new Set([userId, ...(friends.data?.friends ?? [])]);
  const shown = who === 'friends' ? sv.state.players.filter((p) => circle.has(p.userId)) : sv.state.players;
  const grid = [...(entries.data?.keys() ?? [])].sort((a, b) => driverName(a).localeCompare(driverName(b)));

  if (sv.isLoading) return <Loading />;
  if (sv.error) return <LoadError error={sv.error} onRetry={sv.refetch} />;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Survivor' }} />

      <Card style={{ gap: space(2), backgroundColor: c.panel }}>
        <Row gap={2}>
          <Ionicons name="skull-outline" size={20} color={c.primary} />
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 26, color: c.text, fontStyle: 'italic' }}>SURVIVOR · {sv.season?.name ?? ''}</Text>
        </Row>
        <P muted style={{ fontSize: 13.5 }}>
          Each race, pick one driver to finish on the podium. You can’t use a driver twice this season. Miss the podium, or miss a race once you’re in, and you’re out. Last one standing wins.
        </P>
        <Row gap={4} style={{ flexWrap: 'wrap' }}>
          <Stat label="Still in" value={String(alive)} color={c.good} />
          <Stat label="Out" value={String(sv.state.players.length - alive)} color={c.bad} />
          <Stat label="You" value={me ? (me.alive ? `In · ${me.survived}✓` : `Out R${me.outRound}`) : sv.state.entriesOpen ? 'Not in yet' : 'Entries closed'} color={me?.alive ? c.good : c.muted} />
        </Row>
      </Card>

      {sv.state.winner ? (
        <Card tone="gold" style={{ alignItems: 'center', gap: space(1) }}>
          <Ionicons name="trophy" size={28} color={c.gold} />
          <Strong style={{ fontSize: 18 }}>{sv.state.winner === userId ? 'You’re the last one standing!' : `${nameOf(sv.state.winner)} is the last one standing`}</Strong>
        </Card>
      ) : null}

      {current ? (
        <View style={{ gap: space(2) }}>
          <SectionHeader title={`R${current.round} · ${current.name}`} action={<P faint style={{ fontSize: 12 }}>locks in {countdown(current.locksAt)}</P>} />
          {!canPick ? (
            <Card><P muted style={{ fontSize: 14 }}>{me && !me.alive ? `You went out in round ${me.outRound}. You can still follow the others below.` : `Entries closed after the first ${ENTRY_ROUNDS} races. Join next season.`}</P></Card>
          ) : entries.isLoading ? <Loading /> : grid.length === 0 ? (
            <Card><P muted>The entry list isn’t out yet. Check back closer to the weekend.</P></Card>
          ) : (
            <>
              {saved && myPick && !chosen ? (
                <Row gap={1.5}>
                  <Ionicons name="checkmark-circle" size={16} color={c.good} />
                  <P style={{ fontSize: 13, color: c.good, flex: 1 }}>Locked in: {driverName(myPick)}. You can change it until lights out.</P>
                </Row>
              ) : (
                <P muted style={{ fontSize: 13 }}>{myPick ? `Your pick: ${driverName(myPick)}. You can change it until lights out.` : me ? 'Tap a driver, then confirm. Pick before lights out, or you’re out.' : 'Tap a driver, then confirm to join. Entries close after the first four races.'}</P>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                {grid.map((id, i) => {
                  const on = myPick === id;
                  const sel = chosen === id;
                  const taken = used.has(id);
                  // two tiles a row: the confirm bar goes straight after the chosen driver's row
                  const ci = chosen ? grid.indexOf(chosen) : -1;
                  const confirmHere = ci >= 0 && i === Math.min(ci | 1, grid.length - 1);
                  return (
                    <React.Fragment key={id}>
                    <Pressable
                      disabled={taken || act.isPending}
                      onPress={() => { act.reset(); setSaved(false); setChosen(on ? null : id); }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on || sel, disabled: taken }}
                      accessibilityLabel={`${driverName(id)}${taken ? ', already used this season' : ''}`}
                      style={{ flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(3), borderRadius: radius.md, borderWidth: on || sel ? 2 : 1, borderColor: sel ? c.primary : on ? c.good : c.border, backgroundColor: sel ? c.primarySoft : on ? c.goodSoft : c.surface, opacity: taken ? 0.35 : 1 }}
                    >
                      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: sel ? c.primary : on ? c.good : c.borderStrong }} />
                      <View style={{ flex: 1 }}>
                        <Strong style={{ fontSize: 14 }} numberOfLines={1}>{driverName(id)}</Strong>
                        <P faint style={{ fontSize: 11.5 }} numberOfLines={1}>{taken ? 'Used this season' : entries.data?.get(id)?.team}</P>
                      </View>
                      {on ? <Ionicons name="checkmark-circle" size={18} color={c.good} /> : sel ? <Ionicons name="radio-button-on" size={18} color={c.primary} /> : null}
                    </Pressable>
                    {confirmHere && chosen ? (
                      <View style={{ flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(2.5), borderRadius: radius.md, borderWidth: 1, borderColor: c.primary, backgroundColor: c.panel }}>
                        <View style={{ flex: 1 }}>
                          <Strong style={{ fontSize: 14 }} numberOfLines={1}>{surname(driverName(chosen))} for R{current.round}?</Strong>
                          <P faint style={{ fontSize: 11.5 }} numberOfLines={1}>{myPick ? `Replaces ${surname(driverName(myPick))}` : 'One use a season'}</P>
                        </View>
                        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={8} disabled={act.isPending} onPress={() => setChosen(null)} style={({ pressed }) => ({ padding: 6, opacity: pressed ? 0.6 : 1 })}>
                          <Ionicons name="close" size={20} color={c.muted} />
                        </Pressable>
                        <Button small variant="good" icon="checkmark" title="Confirm" loading={act.isPending} onPress={() => act.mutate({ weekend: current.id, driver: chosen }, { onSuccess: () => { setChosen(null); setSaved(true); } })} />
                      </View>
                    ) : null}
                    </React.Fragment>
                  );
                })}
              </View>
              <ErrorText error={act.error} />
            </>
          )}
        </View>
      ) : (
        <Card><P muted>No race to pick for right now. Survivor starts again when the next calendar is out.</P></Card>
      )}

      <View style={{ gap: space(2) }}>
        <SectionHeader title="The field" />
        <Segmented value={who} onChange={setWho} options={[{ value: 'everyone', label: 'Everyone' }, { value: 'friends', label: 'You + friends' }]} />
        {shown.length === 0 ? (
          <Empty icon="skull-outline" title="Nobody in yet" body={sv.state.entriesOpen ? 'Be the first: make a pick above.' : 'Nobody entered this season.'} />
        ) : (
          <Card style={{ padding: 0, gap: 0 }}>
            {shown.map((p, i) => (
              <Pressable key={p.userId} onPress={() => peek(p.userId)} accessibilityRole="link">
                <View style={{ paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: c.border, backgroundColor: p.userId === userId ? c.primarySoft : undefined, opacity: p.alive ? 1 : 0.6, gap: space(1.5) }}>
                  <Row gap={2}>
                    <Ionicons name={p.alive ? 'heart' : 'skull'} size={14} color={p.alive ? c.good : c.faint} />
                    <Strong style={{ flex: 1 }} numberOfLines={1}>{nameOf(p.userId)}</Strong>
                    <Label color={p.alive ? c.good : c.faint}>{p.alive ? `${p.survived} survived` : `Out R${p.outRound}`}</Label>
                  </Row>
                  <Row gap={1.5} style={{ flexWrap: 'wrap' }}>
                    {p.rounds.map((r) => {
                      const o = OUTCOME[sv.hidden.has(r.weekendId) && r.outcome === 'pending' ? 'pending' : r.outcome];
                      return (
                        <View key={r.weekendId} accessibilityLabel={`Round ${r.round}: ${driverName(r.driver)}, ${o.label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.surfaceAlt }}>
                          <Ionicons name={o.icon as never} size={11} color={o.color} />
                          <Text style={{ fontFamily: font.mono, fontSize: 10.5, color: c.muted }}>R{r.round} {r.driver ? driverName(r.driver).split(' ').slice(-1)[0] : '-'}</Text>
                        </View>
                      );
                    })}
                  </Row>
                </View>
              </Pressable>
            ))}
          </Card>
        )}
        {sv.hidden.size ? (
          <Row gap={2}>
            <Ionicons name="eye-off-outline" size={14} color={c.gold} />
            <P faint style={{ fontSize: 12, flex: 1 }}>{sv.hidden.size} race{sv.hidden.size === 1 ? '' : 's'} hidden by Spoiler Shield. Reveal the race on its weekend page to see who survived.</P>
            <Button small variant="ghost" title="Go" onPress={() => router.push(`/weekend/${[...sv.hidden][0]}`)} />
          </Row>
        ) : null}
      </View>
    </Screen>
  );
}

const surname = (name: string) => name.split(' ').slice(-1)[0];

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ gap: 1 }}>
      <Label style={{ fontSize: 10 }}>{label}</Label>
      <Text style={{ fontFamily: font.mono, fontSize: 18, color }}>{value}</Text>
    </View>
  );
}
