/**
 * A group's season awards: handed out once the season's last race is settled (and, with Spoiler
 * Shield on, revealed). Before that, a teaser of what's up for grabs.
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCalendar, useGroupSeasonRows, useReveals, useSeasons, useStandings } from '@/lib/data';
import { seasonAwards } from '@/lib/social';
import { useAuth } from '@/providers/AuthProvider';
import { ChequeredFlag } from './ChequeredFlag';
import { AwardsNightButton } from './AwardsNight';
import { Card, Mono, P, Row, SectionHeader, Strong } from './ui';
import { peek } from './CardPeek';
import { c, font, radius, space } from '@/theme/tokens';

const ICON_COLOR: Record<string, string> = { champion: c.gold, send_it: c.push, push: c.push, podium: c.gold, sharp: c.good, spoon: c.bronze };

export function SeasonAwards({ groupId, groupName, members }: { groupId: string; groupName?: string; members: { user_id: string; profiles?: { display_name: string } | null }[] }) {
  const { profile } = useAuth();
  const seasons = useSeasons();
  const reveals = useReveals();
  const now = Date.now();
  const list = seasons.data ?? [];
  // the latest season that has started: the current one, or the last one between seasons
  const started = list.filter((s) => Date.parse(s.starts_at) <= now);
  const season = started[started.length - 1];
  const calendar = useCalendar(season?.id);
  const weekends = calendar.data ?? [];
  const shield = profile?.spoiler_free !== false;
  const finished = weekends.length > 0 && weekends.every((w) => w.status === 'settled')
    && (!shield || weekends.every((w) => w.sessions.every((s) => s.status !== 'settled' || reveals.data?.has(s.id))));
  const rows = useGroupSeasonRows(groupId, finished ? weekends.map((w) => w.id) : []);
  const table = useStandings(season?.id, null, groupId);
  const name = (id: string) => members.find((m) => m.user_id === id)?.profiles?.display_name ?? 'Someone';
  if (!season) return null;

  if (!finished) {
    return (
      <View style={{ gap: space(3) }}>
        <SectionHeader title={`${season.name} awards`} />
        <Card style={{ gap: space(2) }}>
          <P muted style={{ fontSize: 13 }}>Handed out after the final race{weekends.length ? ` (${weekends[weekends.length - 1].name})` : ''}:</P>
          <Row gap={2} style={{ flexWrap: 'wrap' }}>
            {['Champion', 'Send It King', 'Push Master', 'Podium Prophet', 'Sharpshooter', 'Wooden Spoon'].map((t) => (
              <View key={t} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ fontFamily: font.bodySemi, fontSize: 12, color: c.muted }}>{t}</Text>
              </View>
            ))}
          </Row>
        </Card>
      </View>
    );
  }

  const awards = seasonAwards(rows.data ?? [], new Map((table.data ?? []).map((r) => [r.user_id, r.points])));
  if (!awards.length) return null;
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title={`${season.name} awards`} />
      <ChequeredFlag title="Season over" caption="The awards for this group's season." />
      <AwardsNightButton storageKey={`awards-night:${groupId}:${season.id}`} heading={`${season.name} awards`} group={groupName ?? 'Your group'}
        awards={awards.map((a) => ({ ...a, winners: a.winners.map(name), color: ICON_COLOR[a.key] ?? c.gold }))} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {awards.map((a) => (
          <View key={a.key} style={{ flexBasis: '48%', flexGrow: 1, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: `${ICON_COLOR[a.key] ?? c.gold}77`, padding: space(3), gap: 4 }}>
            <Row gap={2}>
              <Ionicons name={a.icon as never} size={16} color={ICON_COLOR[a.key] ?? c.gold} />
              <Strong style={{ fontSize: 13.5, flex: 1 }} numberOfLines={1}>{a.title}</Strong>
            </Row>
            {a.winners.map((w) => (
              <Pressable key={w} onPress={() => peek(w)} accessibilityRole="link" accessibilityLabel={`${a.title}: ${name(w)}. Open profile`}>
                <Text style={{ fontFamily: font.displayHeavy, fontSize: 18, color: c.text }} numberOfLines={1}>{name(w)}</Text>
              </Pressable>
            ))}
            <Mono size={11} color={c.muted}>{a.value.toUpperCase()}</Mono>
            <P faint style={{ fontSize: 11.5 }}>{a.blurb}</P>
          </View>
        ))}
      </View>
    </View>
  );
}
