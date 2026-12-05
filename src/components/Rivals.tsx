/**
 * Your two rivals for the season: one from your groups, one from everyone playing. Picked at random
 * (and kept all season), with this season's head to head and the gap in the championship.
 */
import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useCareer, useDriverProfile, useGroupMates, useStandings, useWeekends } from '@/lib/data';
import { headToHead } from '@/lib/progress';
import { pickRivals } from '@/lib/social';
import { lookFor } from '@/lib/cosmetics';
import { useAuth } from '@/providers/AuthProvider';
import { LevelAvatar } from './Career';
import { Label, Mono, P, Row, SectionHeader, Strong } from './ui';
import { c, radius, space } from '@/theme/tokens';

export function Rivals({ seasonId }: { seasonId?: string }) {
  const { userId } = useAuth();
  const board = useStandings(seasonId, null, 'global');
  const mates = useGroupMates();
  const weekends = useWeekends(seasonId);
  if (!userId || !seasonId) return null;
  const world = (board.data ?? []).map((r) => r.user_id);
  const rivals = pickRivals(seasonId, userId, mates.data ?? [], world);
  if (!rivals.group && !rivals.world) return null;
  const seasonWeekends = new Set((weekends.data ?? []).map((w) => w.id));
  return (
    <View style={{ gap: space(2.5) }}>
      <SectionHeader title="Your rivals" action={<P faint style={{ fontSize: 12 }}>New draw every season</P>} />
      <View style={{ gap: space(2) }}>
        {rivals.group ? <RivalRow label="Group rival" id={rivals.group} me={userId} seasonWeekends={seasonWeekends} points={board.data} /> : null}
        {rivals.world ? <RivalRow label="World rival" id={rivals.world} me={userId} seasonWeekends={seasonWeekends} points={board.data} /> : null}
      </View>
    </View>
  );
}

function RivalRow({ label, id, me, seasonWeekends, points }: { label: string; id: string; me: string; seasonWeekends: Set<string>; points?: { user_id: string; points: number }[] }) {
  const them = useCareer(id);
  const mine = useCareer(me);
  const profile = useDriverProfile(id);
  if (!profile.data) return null;
  const season = (rows: typeof them.rows) => rows.filter((r) => seasonWeekends.has(r.weekend_id));
  const h2h = headToHead(season(mine.rows), season(them.rows));
  const myPts = points?.find((r) => r.user_id === me)?.points ?? 0;
  const theirPts = points?.find((r) => r.user_id === id)?.points ?? 0;
  const gap = myPts - theirPts;
  const ahead = h2h.mine > h2h.theirs || (h2h.mine === h2h.theirs && gap > 0);
  const level = h2h.mine === h2h.theirs && gap === 0;
  return (
    <Pressable
      onPress={() => router.push(`/driver/${id}`)}
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${profile.data.display_name}. Weekends won ${h2h.mine} to ${h2h.theirs}. Open profile`}
      style={({ pressed }) => ({ backgroundColor: pressed ? c.surfaceAlt : c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space(3), flexDirection: 'row', alignItems: 'center', gap: space(3) })}
    >
      <LevelAvatar name={profile.data.display_name} info={them.info} streak={them.streak.current} size={40} look={lookFor(profile.data, them.info.level)} />
      <View style={{ flex: 1 }}>
        <Label style={{ fontSize: 11, letterSpacing: 0.4 }}>{label}</Label>
        <Strong numberOfLines={1}>{profile.data.display_name}</Strong>
        <P faint style={{ fontSize: 12 }} numberOfLines={2}>{them.info.title}{gap !== 0 ? ` · you're ${Math.abs(gap)} pts ${gap > 0 ? 'ahead' : 'behind'}` : ''}</P>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Row gap={1}>
          <Mono size={20} color={level ? c.text : ahead ? c.good : c.primary}>{h2h.mine}</Mono>
          <Mono size={14} color={c.faint}>–</Mono>
          <Mono size={20} color={c.text}>{h2h.theirs}</Mono>
        </Row>
        <Mono size={11} color={c.faint}>{h2h.weekends ? 'WEEKENDS WON' : 'NO SHARED WEEKENDS'}</Mono>
      </View>
    </Pressable>
  );
}
