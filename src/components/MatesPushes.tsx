/**
 * Once a section is in Parc Fermé: your friends' and group mates' Push Laps for it, with
 * reactions. Only the pick is shown, not how it went, so Spoiler Shield is never broken here.
 */
import React from 'react';
import { View } from 'react-native';
import { useFriendships, useGroupMates, useNames } from '@/lib/data';
import type { PickRow, QuestionRow } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { PicksWithReactions, type PickRow as Row } from './Reactions';
import { Card, P, SectionHeader } from './ui';
import { space } from '@/theme/tokens';

export function MatesPushes({ sessionId, picks, questions }: { sessionId: string; picks: PickRow[]; questions: QuestionRow[] }) {
  const { userId } = useAuth();
  const friends = useFriendships();
  const mates = useGroupMates();
  const people = new Set([...(friends.data?.friends ?? []), ...(mates.data ?? []), ...(userId ? [userId] : [])]);
  const pushes = picks.filter((p) => p.is_push && p.session_id === sessionId && people.has(p.user_id));
  const owners = [...new Set(pushes.map((p) => p.user_id))];
  const names = useNames(owners);
  if (!owners.some((u) => u !== userId)) return null;
  const nameOf = new Map((names.data ?? []).map((n) => [n.id, n.display_name || n.username]));
  const rows: Row[] = owners.map((u) => {
    const mine = pushes.filter((p) => p.user_id === u).sort((a, b) => a.slot - b.slot);
    const q = questions.find((x) => x.id === mine[0].question_id);
    const labels = mine.map((p) => q?.options.find((o) => o.id === p.option_id)?.label ?? '?');
    return { owner: u, name: nameOf.get(u) ?? '…', pick: labels.join(', '), sub: q?.prompt, target: `push:${sessionId}` };
  });
  return (
    <View style={{ gap: space(2.5) }}>
      <SectionHeader title="Your mates’ Push Laps" />
      <P muted style={{ fontSize: 13, marginTop: -space(1.5) }}>Everyone’s all-in pick for this section. Let them know what you think.</P>
      <Card style={{ paddingVertical: 0 }}>
        <PicksWithReactions rows={rows} />
      </Card>
    </View>
  );
}
