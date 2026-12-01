import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSurvivor } from '@/lib/survivorData';
import { countdown } from '@/lib/format';
import { Card, Mono, P, Row, Tag } from './ui';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, space } from '@/theme/tokens';

/** SURVIVOR on the home screen: are you still in, and have you picked for this race? */
export function SurvivorPromo() {
  const { userId } = useAuth();
  const sv = useSurvivor();
  const cur = sv.state.current;
  if (sv.isLoading || (!cur && !sv.state.players.length)) return null;
  const me = sv.state.players.find((p) => p.userId === userId);
  const picked = cur ? sv.picks.some((p) => p.user_id === userId && p.weekend_id === cur.id) : false;
  const alive = sv.state.players.filter((p) => p.alive).length;
  const line = me
    ? !me.alive ? `You went out in round ${me.outRound}. ${alive} still standing.`
      : cur && !picked ? `You’re in. Pick a podium driver before lights out (${countdown(cur.locksAt)}) or you’re out.`
      : `You’re in · ${me.survived} survived${cur ? ' · pick made' : ''}`
    : sv.state.entriesOpen && cur ? 'One driver a race. Podium or you’re out. Join now.' : `${alive} still standing.`;
  const urgent = !!(me?.alive && cur && !picked);
  return (
    <Card onPress={() => router.push('/survivor')} stripe={urgent ? c.caution : c.primary} style={{ gap: space(2.5) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Tag label={urgent ? 'Pick needed' : 'Season mode'} color={urgent ? c.caution : c.primary} />
        <Mono size={11} color={c.faint}>{alive} STILL IN</Mono>
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 26, color: c.text }}>SURVIVOR</Text>
          <P muted style={{ fontSize: 13.5 }}>{line}</P>
        </View>
        <Ionicons name="chevron-forward" size={20} color={c.muted} />
      </Row>
    </Card>
  );
}
