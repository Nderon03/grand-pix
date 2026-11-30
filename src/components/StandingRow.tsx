import React from 'react';
import { Text, View } from 'react-native';
import { Avatar, P, Row, Strong } from './ui';
import type { LeaderRow } from '@/lib/types';
import { c, font, space } from '@/theme/tokens';

/** One line of a leaderboard: P1 in gold, your own row highlighted. */
export function StandingRow({ r, pos, me }: { r: LeaderRow; pos: number; me: boolean }) {
  const medal = pos === 1 ? c.gold : pos === 2 ? c.silver : pos === 3 ? c.bronze : c.faint;
  return (
    <Row gap={3} style={{ paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: pos === 1 ? 0 : 1, borderTopColor: c.border, backgroundColor: me ? c.primarySoft : 'transparent' }}>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 20, color: medal, width: 34 }}>P{pos}</Text>
      <Avatar name={r.display_name} size={30} highlight={me} />
      <View style={{ flex: 1 }}>
        <Strong numberOfLines={1}>{r.display_name}</Strong>
        <P muted style={{ fontSize: 12 }}>{r.correct} right{r.bold_correct ? ` · ${r.bold_correct} Send It${r.bold_correct > 1 ? 's' : ''}` : ''}{r.exact_podiums ? ` · ${r.exact_podiums} exact podium${r.exact_podiums > 1 ? 's' : ''}` : ''}</P>
      </View>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 20, color: c.text }}>{r.points}</Text>
    </Row>
  );
}
