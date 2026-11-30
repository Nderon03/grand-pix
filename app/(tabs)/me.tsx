import React, { useMemo, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useMyScores } from '@/lib/data';
import { supabase } from '@/lib/supabase';
import { q } from '@/lib/api';
import { Avatar, Button, Card, Disclaimer, ErrorText, Input, Label, P, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { badgesFor } from '@/lib/badges';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

export default function Me() {
  const { profile, userId, refreshProfile, signOut } = useAuth();
  const scores = useMyScores();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<unknown>(null);
  const rows = scores.data ?? [];
  const stats = useMemo(() => {
    const picks = rows.flatMap((r) => r.breakdown.filter((b) => !b.void));
    return {
      points: rows.reduce((n, r) => n + r.points, 0),
      weekends: new Set(rows.map((r) => r.weekend_id)).size,
      right: picks.filter((b) => b.correct).length,
      picks: picks.length,
      sendIts: picks.filter((b) => b.correct && b.share <= 0.25).length,
      podiums: rows.reduce((n, r) => n + r.exact_podiums, 0),
      pushes: picks.filter((b) => b.isPush && b.correct).length,
    };
  }, [rows]);
  const badges = badgesFor(rows);

  if (!profile) return null;
  async function save(patch: Record<string, unknown>) {
    setError(null);
    try {
      await q(supabase.from('profiles').update(patch).eq('id', userId!));
      await refreshProfile();
      qc.invalidateQueries();
    } catch (e) {
      setError(e);
    }
  }

  return (
    <Screen>
      <Row gap={3}>
        <Avatar name={profile.display_name} size={56} highlight />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 28, color: c.text }} numberOfLines={1}>{profile.display_name}</Text>
          <P muted>@{profile.username}</P>
        </View>
      </Row>

      <Row gap={2}>
        {([['Points', stats.points], ['Weekends', stats.weekends], ['Hit rate', stats.picks ? `${Math.round((stats.right / stats.picks) * 100)}%` : '–']] as const).map(([label, v]) => (
          <View key={label} style={{ flex: 1, backgroundColor: '#07080B', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
            <View style={{ height: 3, backgroundColor: label === 'Points' ? c.primary : label === 'Hit rate' ? c.good : c.gold }} />
            <View style={{ padding: space(3), gap: 2 }}>
              <Label style={{ fontSize: 10 }}>{label}</Label>
              <Text style={{ fontFamily: font.mono, fontSize: 24, color: c.text }}>{v}</Text>
            </View>
          </View>
        ))}
      </Row>

      <View style={{ gap: space(3) }}>
        <SectionHeader title="Badges" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {badges.map((b) => (
            <View key={b.key} style={{ flexBasis: '48%', flexGrow: 1, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: b.tier ? `${b.color}88` : c.border, padding: space(3), gap: 4, opacity: b.tier ? 1 : 0.55 }}>
              <Row gap={2}>
                <Ionicons name={b.icon as never} size={16} color={b.tier ? b.color : c.faint} />
                <Strong style={{ fontSize: 14 }}>{b.name}</Strong>
              </Row>
              <P muted style={{ fontSize: 12 }}>{b.tier ? `${b.tier} · ` : ''}{b.progress}</P>
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: space(3) }}>
        <SectionHeader title="Settings" />
        <Card style={{ gap: space(3) }}>
          <Row style={{ justifyContent: 'space-between' }} gap={3}>
            <View style={{ flex: 1 }}>
              <Strong>Spoiler Shield</Strong>
              <P muted style={{ fontSize: 13 }}>Hide results until you tap to reveal — per session, so you can watch qualifying live and the race on delay.</P>
            </View>
            <Switch value={profile.spoiler_free} onValueChange={(v) => save({ spoiler_free: v })} trackColor={{ true: c.good, false: c.raised }} accessibilityLabel="Spoiler Shield" />
          </Row>
        </Card>
        <Card style={{ gap: space(3) }}>
          <Input label="Display name" value={name} onChangeText={setName} placeholder={profile.display_name} maxLength={30} />
          <Button small variant="secondary" title="Save name" disabled={!name.trim()} onPress={async () => { await save({ display_name: name.trim(), name_set: true }); setName(''); }} />
        </Card>
        <ErrorText error={error} />
        {profile.is_admin ? <Button variant="secondary" icon="construct-outline" title="Race control (admin)" onPress={() => router.push('/admin')} /> : null}
        <Button variant="ghost" icon="log-out-outline" title="Sign out" onPress={() => signOut()} />
      </View>
      <Disclaimer />
    </Screen>
  );
}
