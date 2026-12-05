import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useOLToday } from '@/outsideline/api';
import { rarity } from '@/outsideline/logic';
import { Card, Mono, P, Row, Tag } from './ui';
import { c, font, space } from '@/theme/tokens';

/** Today's OUTSIDE LINE on the home screen: five corner dots, or a nudge to play. */
export function OutsideLinePromo() {
  const today = useOLToday();
  const corners = today.data?.corners ?? [];
  if (!corners.length) return null;
  const done = corners.filter((x) => x.mine).length;
  const pts = corners.reduce((n, x) => n + (x.mine?.points ?? 0), 0);
  return (
    <Card onPress={() => router.push('/outside-line')} stripe={c.push} style={{ gap: space(2.5) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Tag label="Daily lap" color={c.push} />
        <Mono size={11} color={c.faint}>{today.data?.players ?? 0} ON TRACK</Mono>
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 26, color: c.text }}>OUTSIDE <Text style={{ color: c.push }}>LINE</Text></Text>
          <P muted style={{ fontSize: 13.5 }}>{done === corners.length ? `Done today · ${pts} pts. See where you finished` : done ? `${done} of ${corners.length} corners · ${pts} pts so far` : 'Five corners. Name the answer nobody else will.'}</P>
        </View>
        {done === corners.length ? <Ionicons name="checkmark-circle" size={22} color={c.good} accessibilityLabel="Done today" /> : <Ionicons name="chevron-forward" size={20} color={c.muted} />}
      </Row>
      <Row gap={1.5}>
        {corners.map((x) => {
          const col = !x.mine ? c.raised : !x.mine.correct ? '#3A3B47' : rarity(x.mine.points, x.final) >= 0.5 ? c.push : c.good;
          return <View key={x.corner} style={{ flex: 1, height: 6, backgroundColor: col, transform: [{ skewX: '-20deg' }] }} />;
        })}
      </Row>
    </Card>
  );
}
