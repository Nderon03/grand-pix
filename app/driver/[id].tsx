/**
 * A driver's profile, as everyone sees it: helmet with their level border, where they are on the
 * career lap, the badges they chose to show off (only ones they've really earned), their numbers,
 * and how you've done against them. All worked out from settled scores, Spoiler Shield respected.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFriendAction, useFriendships, useAllDrivers, useCareer, useDriverProfile, useEventTierState, useMyScores, useSpoilerSafe } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { FlipCard } from '@/components/FlipCard';
import { Button } from '@/components/ui';
import { router } from 'expo-router';
import { badgesFor } from '@/lib/badges';
import { headToHead } from '@/lib/progress';
import { CareerTrack } from '@/components/Career';
import { Card, Label, LoadError, Loading, Mono, P, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

export default function DriverProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const me = id === userId;
  const driver = useDriverProfile(id);
  const career = useCareer(id);
  const theirs = career.rows;
  const mine = useSpoilerSafe(useMyScores().data);
  const info = career.info;
  const badges = badgesFor(theirs);
  const { tier, occasions } = useEventTierState(id);
  const stats = useMemo(() => {
    const picks = theirs.flatMap((r) => r.breakdown.filter((b) => !b.void));
    const byWeekend = new Map<string, number>();
    for (const r of theirs) byWeekend.set(r.weekend_id, (byWeekend.get(r.weekend_id) ?? 0) + r.points);
    return {
      points: theirs.reduce((n, r) => n + r.points, 0),
      weekends: byWeekend.size,
      hit: picks.length ? `${Math.round((picks.filter((b) => b.correct).length / picks.length) * 100)}%` : '–',
      best: byWeekend.size ? Math.max(...byWeekend.values()) : null,
    };
  }, [theirs]);
  const h2h = me ? null : headToHead(mine, theirs);
  const drivers = useAllDrivers();
  const fs = useFriendships();
  const act = useFriendAction();
  const [width, setWidth] = useState(0);

  if (driver.isLoading) return <Loading />;
  if (driver.isError || !driver.data) return <LoadError error={driver.error} onRetry={() => driver.refetch()} />;
  const d = driver.data;
  // only badges they chose AND have really earned
  const shown = (d.showcase ?? []).map((k) => badges.find((b) => b.key === k)).filter((b) => b && b.tier);
  // what everyone sees: their choices, with anything they haven't unlocked shown as the default
  const look = lookFor(d, info.level, [...badges, ...occasions], tier);

  return (
    <Screen>
      <Stack.Screen options={{ title: me ? 'Your profile' : d.display_name }} />
      {/* the driver card: their livery, helmet, number and line, framed in their level's border */}
      <View onLayout={(e) => setWidth(Math.min(560, e.nativeEvent.layout.width))} style={{ alignItems: 'center' }}>
        {width ? (
          <FlipCard
            width={width}
            name={d.display_name}
            username={d.username}
            look={look}
            info={info}
            streak={career.streak.current}
            badges={shown as NonNullable<(typeof shown)[number]>[]}
            favDriverName={drivers.data?.find((x) => x.id === look.favDriver)?.name}
            rows={theirs}
          />
        ) : null}
        <P faint style={{ fontSize: 12, marginTop: space(1.5) }}>Tap the card to turn it over</P>
      </View>
      {me ? <Button small variant="secondary" icon="color-palette-outline" title="Customise your card" onPress={() => router.push('/me')} /> : (() => {
        const f = fs.data;
        if (!f) return null;
        const busy = act.isPending;
        if (f.friends.includes(d.id)) return <Row gap={2} style={{ justifyContent: 'center' }}><Ionicons name="people" size={16} color={c.good} /><P style={{ color: c.good, fontSize: 13.5 }}>Friends</P><Pressable onPress={() => act.mutate({ action: 'remove', user: d.id })} hitSlop={8}><P faint style={{ fontSize: 12.5 }}>· Unfriend</P></Pressable></Row>;
        if (f.outgoing.includes(d.id)) return <Button small variant="secondary" icon="time-outline" title="Request sent · cancel" loading={busy} onPress={() => act.mutate({ action: 'remove', user: d.id })} />;
        if (f.incoming.includes(d.id)) return <Button small icon="person-add" title={`Accept ${d.display_name}'s request`} loading={busy} onPress={() => act.mutate({ action: 'accept', user: d.id })} />;
        return <Button small icon="person-add-outline" title="Add friend" loading={busy} onPress={() => act.mutate({ action: 'request', user: d.id })} />;
      })()}

      {shown.length ? (
        <Row gap={2} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {shown.map((b) => (
            <View key={b!.key} style={{ alignItems: 'center', gap: 4, width: 96, paddingVertical: space(2.5), borderRadius: radius.md, borderWidth: 1, borderColor: `${b!.color}99`, backgroundColor: `${b!.color}14` }}>
              <Ionicons name={b!.icon as never} size={22} color={b!.color} />
              <Strong style={{ fontSize: 12.5, textAlign: 'center' }} numberOfLines={1}>{b!.name}</Strong>
              <Mono size={10} color={b!.color}>{b!.tier!.toUpperCase()}</Mono>
            </View>
          ))}
        </Row>
      ) : null}

      <Card><CareerTrack info={info} /></Card>

      <Row gap={2} style={{ flexWrap: 'wrap' }}>
        {([['Points', stats.points], ['Weekends', stats.weekends], ['Hit rate', stats.hit], ['In a row', career.streak.current ? `🔥${career.streak.current}` : '–'], ['Best streak', career.streak.best || '–']] as const).map(([label, v]) => (
          <View key={label} style={{ flexGrow: 1, flexBasis: '30%', backgroundColor: '#07080B', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space(2.5), gap: 2 }}>
            <Label style={{ fontSize: 9.5 }}>{label}</Label>
            <Text style={{ fontFamily: font.mono, fontSize: 19, color: c.text }}>{v}</Text>
          </View>
        ))}
      </Row>

      {h2h ? (
        <View style={{ gap: space(3) }}>
          <SectionHeader title="Head to head" />
          <Card style={{ gap: space(2) }}>
            {h2h.weekends ? (
              <>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ alignItems: 'flex-start' }}><Label>You</Label><Text style={{ fontFamily: font.displayHeavy, fontSize: 34, color: h2h.mine >= h2h.theirs ? c.good : c.text }}>{h2h.mine}</Text></View>
                  <Mono size={12} color={c.faint}>{h2h.tied ? `${h2h.tied} TIED` : 'WEEKENDS WON'}</Mono>
                  <View style={{ alignItems: 'flex-end' }}><Label>{d.display_name}</Label><Text style={{ fontFamily: font.displayHeavy, fontSize: 34, color: h2h.theirs > h2h.mine ? c.primary : c.text }}>{h2h.theirs}</Text></View>
                </Row>
                <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: c.borderStrong }}>
                  <View style={{ flex: h2h.mine, backgroundColor: c.good }} />
                  <View style={{ flex: h2h.tied }} />
                  <View style={{ flex: h2h.theirs, backgroundColor: c.primary }} />
                </View>
                <P muted style={{ fontSize: 12.5 }}>Over the {h2h.weekends} weekend{h2h.weekends === 1 ? '' : 's'} you've both played, by points.</P>
              </>
            ) : <P muted style={{ fontSize: 13 }}>You haven't played the same weekend yet. After this one, it's on.</P>}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
