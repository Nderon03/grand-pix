import React, { useMemo, useState } from 'react';
import { AppearancePicker } from '@/components/AppearancePicker';
import { Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { RecapButton } from '@/components/RecapButton';
import { ShareCardButton } from '@/components/ShareCardButton';
import { CollectionButton } from '@/components/Collection';
import { OtherGames, SportsBrain } from '@/components/SportsBrain';
import { HowItWorksButton } from '@/components/Intro';
import { collectionFor } from '@/lib/collection';
import { DriverCard } from '@/components/DriverCard';
import { useEventTierState, useMyScores, useSpoilerSafe, useSettledWeekends } from '@/lib/data';
import { streakFor } from '@/lib/social';
import { supabase } from '@/lib/supabase';
import { q } from '@/lib/api';
import { Button, Card, Disclaimer, ErrorText, Input, Label, P, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { badgesFor } from '@/lib/badges';
import { levelFor, totalXp } from '@/lib/progress';
import { CareerTrack, LevelAvatar } from '@/components/Career';
import { CardEditor } from '@/components/CardEditor';
import { lookFor } from '@/lib/cosmetics';
import { Pressable } from 'react-native';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

export default function Me() {
  const { profile, userId, refreshProfile, signOut } = useAuth();
  const scores = useMyScores();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<unknown>(null);
  // only sections you've seen (Spoiler Shield), so your level never gives a result away
  const rows = useSpoilerSafe(scores.data);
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
  const info = levelFor(totalXp(rows));
  const streak = streakFor(rows, useSettledWeekends());
  const { tier, occasions } = useEventTierState(userId ?? undefined);
  const showcase = profile?.showcase ?? [];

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
        <LevelAvatar name={profile.display_name} info={info} streak={streak.current} size={56} look={lookFor(profile, info.level, [...badges, ...occasions], tier)} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 28, color: c.text }} numberOfLines={1}>{profile.display_name}</Text>
          <P muted>@{profile.username}</P>
        </View>
      </Row>

      <Card style={{ gap: space(2) }}>
        <CareerTrack info={info} />
        <Button small variant="ghost" icon="person-circle-outline" title="See your profile as others do" onPress={() => router.push(`/driver/${userId}`)} />
        <CollectionButton groups={() => collectionFor(info.level, badges, occasions, tier)} />
        <HowItWorksButton />
      </Card>

      <RecapButton />

      <View style={{ gap: space(3) }}>
        <SectionHeader title="Your driver card" action={(() => {
          const look = lookFor(profile, info.level, [...badges, ...occasions], tier);
          const shown = showcase.map((k) => badges.find((b) => b.key === k)).filter((b): b is (typeof badges)[number] => !!b && !!b.tier);
          return (
            <ShareCardButton name={profile.display_name} colors={[look.livery.colors[0], '#0B0B0E', '#E8412C']}
              card={(w) => <DriverCard width={w} name={profile.display_name} username={profile.username} look={look} info={info} streak={streak.current} badges={shown} />}
              lines={[`Level ${info.level} · ${info.title}`, `${stats.points} points · ${stats.podiums} exact podiums${streak.current ? ` · ${streak.current} in a row` : ''}`]} />
          );
        })()} />
        <P muted style={{ fontSize: 13, marginTop: -space(1.5) }}>This is what everyone sees when they tap your name. Liveries, art, patterns and animated effects unlock as you level up; titles come with badges.</P>
        <CardEditor
          key={`${showcase.join()}|${profile.livery}|${profile.helmet}|${profile.car_number}|${profile.tagline}|${profile.fav_driver}|${profile.card_art}|${profile.card_pattern}|${profile.card_effect}|${profile.card_title}`}
          name={profile.display_name}
          username={profile.username}
          info={info}
          streak={streak.current}
          allBadges={badges}
          showcase={showcase}
          eventTier={tier}
          occasions={occasions}
          saved={{ livery: profile.livery, helmet: profile.helmet, car_number: profile.car_number, tagline: profile.tagline, fav_driver: profile.fav_driver, card_art: profile.card_art ?? null, card_pattern: profile.card_pattern ?? null, card_effect: profile.card_effect ?? null, card_title: profile.card_title ?? null }}
          onSave={async (choices, shown) => {
            await q(supabase.from('profiles').update({ ...choices, showcase: shown }).eq('id', userId!));
            await refreshProfile();
            qc.invalidateQueries({ queryKey: ['driver', userId] });
          }}
        />
      </View>

      <Row gap={2}>
        {([['Points', stats.points], ['Races', stats.weekends], ['Hit rate', stats.picks ? `${Math.round((stats.right / stats.picks) * 100)}%` : '–'], ['In a row', streak.current ? `🔥${streak.current}` : '–']] as const).map(([label, v]) => (
          <View key={label} style={{ flex: 1, backgroundColor: c.panel, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
            <View style={{ height: 3, backgroundColor: label === 'Points' ? c.primary : label === 'Hit rate' ? c.good : label === 'In a row' ? c.push : c.gold }} />
            <View style={{ paddingVertical: space(3), paddingHorizontal: space(2), gap: 2 }}>
              <Label style={{ fontSize: 11, letterSpacing: 0.4 }}>{label}</Label>
              <Text style={{ fontFamily: font.mono, fontSize: 24, color: c.text }}>{v}</Text>
            </View>
          </View>
        ))}
      </Row>

      <SportsBrain here="f1" />

      <View style={{ gap: space(3) }}>
        <SectionHeader title="Badges" action={<P faint style={{ fontSize: 12 }}>★ = on your card ({showcase.length}/3)</P>} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {badges.map((b) => {
            const shown = showcase.includes(b.key);
            return (
              <View
                key={b.key}
                accessibilityLabel={`${b.name}${b.tier ? `, ${b.tier}` : ', locked'}${shown ? ', on your profile' : ''}`}
                style={{ flexBasis: '48%', flexGrow: 1, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: shown ? 2 : 1, borderColor: shown ? b.color : b.tier ? `${b.color}88` : c.border, padding: space(3), gap: 4, opacity: b.tier ? 1 : 0.55 }}
              >
                <Row gap={2}>
                  <Ionicons name={b.icon as never} size={16} color={b.tier ? b.color : c.faint} />
                  <Strong style={{ fontSize: 14, flex: 1 }}>{b.name}</Strong>
                  {b.tier ? <Ionicons name={shown ? 'star' : 'star-outline'} size={14} color={shown ? c.gold : c.faint} /> : null}
                </Row>
                <P muted style={{ fontSize: 12 }}>{b.tier ? `${b.tier} · ` : ''}{b.progress}</P>
              </View>
            );
          })}
        </View>
        <P faint style={{ fontSize: 12 }}>Choose which badges show on your card in the Badges tab of your card above (up to three).</P>
      </View>

      <View style={{ gap: space(3) }}>
        <SectionHeader title="Settings" />
        <Card style={{ gap: space(3) }}>
          <Row style={{ justifyContent: 'space-between' }} gap={3}>
            <View style={{ flex: 1 }}>
              <Strong>Spoiler Shield</Strong>
              <P muted style={{ fontSize: 13 }}>Hide results until you tap to reveal, per session, so you can watch qualifying live and the race on delay.</P>
            </View>
            <Switch value={profile.spoiler_free} onValueChange={(v) => save({ spoiler_free: v })} trackColor={{ true: c.good, false: c.raised }} accessibilityLabel="Spoiler Shield" />
          </Row>
        </Card>
        <Card style={{ gap: space(3) }}>
          <Input label="Display name" value={name} onChangeText={setName} placeholder={profile.display_name} maxLength={30} />
          <Button small variant="secondary" title="Save name" disabled={!name.trim()} onPress={async () => { await save({ display_name: name.trim(), name_set: true }); setName(''); }} />
        </Card>
        <ErrorText error={error} />
        <Card><AppearancePicker /></Card>
        {profile.is_admin ? <Button variant="secondary" icon="construct-outline" title="Race control (admin)" onPress={() => router.push('/admin')} /> : null}
        <Button variant="ghost" icon="log-out-outline" title="Sign out" onPress={() => signOut()} />
      </View>
      <OtherGames here="f1" />
      <Disclaimer />
    </Screen>
  );
}
