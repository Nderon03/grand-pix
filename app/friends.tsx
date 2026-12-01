/**
 * Friends: find people by username, answer requests, see your friends and how you stack up
 * against them this season. Tap anyone for their driver card.
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCareer, useCurrentSeason, useFindDrivers, useFriendAction, useFriendships, useNames, useStandings } from '@/lib/data';
import { TimingTower } from '@/components/Broadcast';
import { Helmet } from '@/components/DriverCard';
import { lookFor } from '@/lib/cosmetics';
import { Button, Card, Empty, ErrorText, Input, LoadError, Loading, P, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { c, radius, space } from '@/theme/tokens';

export default function Friends() {
  const { userId } = useAuth();
  const fs = useFriendships();
  const act = useFriendAction();
  const [term, setTerm] = useState('');
  const found = useFindDrivers(term);
  const season = useCurrentSeason();
  const board = useStandings(season.data?.id, null, 'global');
  const f = fs.data ?? { friends: [], incoming: [], outgoing: [] };
  const names = useNames([...f.friends, ...f.incoming, ...f.outgoing]);
  const who = (id: string) => names.data?.find((n) => n.id === id);

  if (fs.isLoading) return <Loading />;
  if (fs.isError) return <LoadError error={fs.error} onRetry={() => fs.refetch()} />;
  const circle = new Set([userId, ...f.friends]);
  const table = (board.data ?? []).filter((r) => circle.has(r.user_id));
  const status = (id: string) => (f.friends.includes(id) ? 'friends' : f.outgoing.includes(id) ? 'requested' : f.incoming.includes(id) ? 'incoming' : null);

  const person = (id: string, right: React.ReactNode, sub?: string) => {
    const p = who(id);
    return (
      <Row key={id} gap={3} style={{ paddingVertical: space(2.5) }}>
        <Pressable onPress={() => router.push(`/driver/${id}`)} accessibilityRole="link" accessibilityLabel={`${p?.display_name ?? 'Driver'}. Open profile`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <FriendHelmet id={id} name={p?.display_name ?? '?'} choices={p} />
          <View style={{ flex: 1 }}>
            <Strong numberOfLines={1}>{p?.display_name ?? '…'}</Strong>
            <P muted style={{ fontSize: 12 }} numberOfLines={1}>{sub ?? `@${p?.username ?? ''}`}</P>
          </View>
        </Pressable>
        {right}
      </Row>
    );
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Friends' }} />

      <View style={{ gap: space(2) }}>
        <Input value={term} onChangeText={setTerm} placeholder="Find a driver by username or name" autoCapitalize="none" autoCorrect={false} />
        {term.trim().length >= 2 ? (
          <Card style={{ paddingVertical: space(1) }}>
            {found.isLoading ? <Loading /> : (found.data ?? []).length === 0 ? <P muted style={{ fontSize: 13, paddingVertical: space(2) }}>Nobody by that name yet.</P> : (found.data ?? []).map((p) => {
              const st = status(p.id);
              return (
                <Row key={p.id} gap={3} style={{ paddingVertical: space(2) }}>
                  <Pressable onPress={() => router.push(`/driver/${p.id}`)} style={{ flex: 1 }}>
                    <Strong numberOfLines={1}>{p.display_name}</Strong>
                    <P muted style={{ fontSize: 12 }}>@{p.username}</P>
                  </Pressable>
                  {st === 'friends' ? <Row gap={1}><Ionicons name="checkmark-circle" size={16} color={c.good} /><P style={{ fontSize: 13, color: c.good }}>Friends</P></Row>
                    : st === 'requested' ? <P muted style={{ fontSize: 13 }}>Requested</P>
                    : <Button small title={st === 'incoming' ? 'Accept' : 'Add'} icon="person-add-outline" loading={act.isPending && act.variables?.user === p.id} onPress={() => act.mutate({ action: st === 'incoming' ? 'accept' : 'request', user: p.id })} />}
                </Row>
              );
            })}
          </Card>
        ) : null}
        <ErrorText error={act.error} />
      </View>

      {f.incoming.length ? (
        <View style={{ gap: space(2) }}>
          <SectionHeader title="Requests" action={<View style={{ backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: 8 }}><P style={{ fontSize: 12, color: '#fff' }}>{f.incoming.length}</P></View>} />
          <Card style={{ paddingVertical: space(1) }}>
            {f.incoming.map((id) => person(id, (
              <Row gap={2}>
                <Button small title="Accept" onPress={() => act.mutate({ action: 'accept', user: id })} />
                <Pressable onPress={() => act.mutate({ action: 'decline', user: id })} hitSlop={8} accessibilityRole="button" accessibilityLabel="Decline"><Ionicons name="close" size={20} color={c.muted} /></Pressable>
              </Row>
            ), 'wants to be friends'))}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: space(2) }}>
        <SectionHeader title="Friends" action={<P faint style={{ fontSize: 12 }}>{f.friends.length}</P>} />
        {f.friends.length === 0 ? (
          <Empty icon="people-outline" title="No friends yet" body="Search for someone above, or tap Add friend on anyone's driver card — from a leaderboard, a group or your rivals." />
        ) : (
          <Card style={{ paddingVertical: space(1) }}>
            {f.friends.map((id) => person(id, <Ionicons name="chevron-forward" size={16} color={c.faint} />))}
          </Card>
        )}
      </View>

      {f.friends.length && table.length > 1 ? (
        <View style={{ gap: space(2) }}>
          <SectionHeader title={`${season.data?.name ?? ''} · you and your friends`} />
          <TimingTower rows={table} me={userId} />
        </View>
      ) : null}

      {f.outgoing.length ? (
        <View style={{ gap: space(2) }}>
          <SectionHeader title="Sent" />
          <Card style={{ paddingVertical: space(1) }}>
            {f.outgoing.map((id) => person(id, <Pressable onPress={() => act.mutate({ action: 'remove', user: id })} hitSlop={8}><P muted style={{ fontSize: 13 }}>Cancel</P></Pressable>, 'waiting for them to accept'))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

/** Their real helmet: designs are shown only if their level has unlocked them. */
function FriendHelmet({ id, name, choices }: { id: string; name: string; choices?: { livery: string | null; helmet: string | null } }) {
  const career = useCareer(id);
  return <Helmet name={name} look={lookFor(choices, career.info.level)} size={36} />;
}
