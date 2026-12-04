import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentSeason, useGroup, useReveals, useStandings, useTiers, useWeekends } from '@/lib/data';
import { TierRing } from '@/components/TierRing';
import { rpc } from '@/lib/api';
import { shareInvite } from '@/lib/invite';
import { Avatar, Button, Card, Empty, ErrorText, Input, Label, LoadError, Loading, P, Pill, Row, Screen, SectionHeader, Segmented, Strong } from '@/components/ui';
import { TimingTower } from '@/components/Broadcast';
import { SeasonAwards } from '@/components/SeasonAwards';
import { useConfirm } from '@/components/Confirm';
import { peek } from '@/components/CardPeek';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

type Range = 'weekend' | 'season';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isGlobal = id === 'global';
  const group = useGroup(id);
  const season = useCurrentSeason();
  const weekends = useWeekends(season.data?.id);
  const reveals = useReveals();
  const { profile, userId } = useAuth();
  const [range, setRange] = useState<Range>('season');

  // the last weekend you can see results for (Spoiler Shield: every settled session revealed)
  const spoilerFree = profile?.spoiler_free !== false;
  const visible = (weekends.data ?? []).filter((w) => {
    const settled = w.sessions.filter((s) => s.status === 'settled');
    return settled.length > 0 && (!spoilerFree || settled.every((s) => reveals.data?.has(s.id)));
  });
  const last = visible[visible.length - 1];
  const board = useStandings(season.data?.id, range === 'weekend' ? last?.id ?? null : null, id ?? 'global');

  if (!isGlobal && group.isLoading) return <Loading />;
  if (!isGlobal && group.isError) return <LoadError error={group.error} onRetry={() => group.refetch()} />;
  const g = group.data?.group;
  const rows = range === 'weekend' && !last ? [] : board.data ?? [];

  return (
    <Screen>
      <Stack.Screen options={{ title: isGlobal ? 'Everyone' : g?.name ?? 'Group' }} />
      {!isGlobal && g ? <InviteCard name={g.name} code={g.invite_code} members={group.data!.members.length} /> : null}

      <View style={{ gap: space(3) }}>
        <SectionHeader title="Standings" />
        <Segmented<Range> value={range} onChange={setRange} options={[{ value: 'weekend', label: last ? `Last weekend` : 'Last weekend' }, { value: 'season', label: season.data ? `${season.data.name} season` : 'Season' }]} />
        {range === 'weekend' && last ? <P muted style={{ fontSize: 13 }}>{last.name}</P> : null}
        {board.hiddenSessions > 0 ? (
          <Row gap={1.5}><Ionicons name="eye-off-outline" size={14} color={c.muted} /><P muted style={{ fontSize: 12.5, flex: 1 }}>Spoiler Shield: {board.hiddenSessions} session{board.hiddenSessions > 1 ? 's' : ''} you haven’t revealed {board.hiddenSessions > 1 ? 'are' : 'is'} left out until you do.</P></Row>
        ) : null}
        {board.isLoading ? <Loading /> : rows.length === 0 && board.hiddenSessions > 0 ? (
          <Empty icon="eye-off-outline" title="Hidden by Spoiler Shield" body="Reveal the results on each weekend to see where everyone stands." />
        ) : rows.length === 0 ? (
          <Empty icon="podium-outline" title="No results yet" body={range === 'weekend' ? 'Standings show up once a weekend’s results are in (and you’ve revealed them).' : 'The table fills in after the first qualifying session is scored.'} />
        ) : (
          <TimingTower rows={rows} me={userId} />
        )}
      </View>

      {!isGlobal && g ? <SeasonAwards groupId={g.id} groupName={g.name} members={group.data!.members} /> : null}
      {!isGlobal && g ? <Members groupId={g.id} members={group.data!.members} /> : null}
    </Screen>
  );
}

function InviteCard({ name, code, members }: { name: string; code: string; members: number }) {
  return (
    <Card tone="primary" style={{ gap: space(3) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label color={c.primary}>{members} {members === 1 ? 'member' : 'members'}</Label>
        <Pill label="Invite code" icon="key-outline" color={c.muted} />
      </Row>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 38, letterSpacing: 8, color: c.text, textAlign: 'center' }} selectable>{code}</Text>
      <Button title="Invite friends" icon="share-outline" onPress={() => shareInvite(name, code)} />
    </Card>
  );
}

function Members({ groupId, members }: { groupId: string; members: { user_id: string; role: string; profiles: { display_name: string; username: string } }[] }) {
  const { userId } = useAuth();
  const ask = useConfirm();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<unknown>(null);
  const isHost = members.some((m) => m.user_id === userId && m.role === 'owner');
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['group', groupId] }), qc.invalidateQueries({ queryKey: ['groups'] })]);
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); await refresh(); } catch (e) { setError(e); }
  };

  const tiers = useTiers(members.map((m) => m.user_id));
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Members" />
      <Card style={{ padding: 0, gap: 0 }}>
        {members.map((m, i) => (
          <Row key={m.user_id} gap={3} style={{ paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
            <Pressable onPress={() => peek(m.user_id)} accessibilityRole="link" accessibilityLabel={`${m.profiles?.display_name}. Open profile`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <TierRing tier={tiers.get(m.user_id)} size={32}><Avatar name={m.profiles?.display_name ?? '?'} size={32} highlight={m.user_id === userId} /></TierRing>
              <View style={{ flex: 1 }}>
                <Strong numberOfLines={1}>{m.profiles?.display_name}{m.role === 'owner' ? ' ★' : ''}</Strong>
                <P muted style={{ fontSize: 12 }}>@{m.profiles?.username}</P>
              </View>
            </Pressable>
            {isHost && m.user_id !== userId ? (
              <Row gap={3}>
                <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={`Make ${m.profiles?.display_name} host`} onPress={async () => {
                  if (await ask({ title: 'Hand over the group?', message: `${m.profiles?.display_name} becomes the host and you become a member.`, confirmLabel: 'Make host', icon: 'star-outline' })) run(() => rpc('make_host', { p_group: groupId, p_user: m.user_id }));
                }}><Ionicons name="star-outline" size={18} color={c.muted} /></Pressable>
                <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${m.profiles?.display_name}`} onPress={async () => {
                  if (await ask({ title: 'Remove from group?', message: `${m.profiles?.display_name} leaves the group. Their picks stay theirs.`, confirmLabel: 'Remove', danger: true })) run(() => rpc('remove_member', { p_group: groupId, p_user: m.user_id }));
                }}><Ionicons name="person-remove-outline" size={18} color={c.bad} /></Pressable>
              </Row>
            ) : null}
          </Row>
        ))}
      </Card>

      {isHost ? (
        <Card style={{ gap: space(3) }}>
          <Label>Host tools</Label>
          <Input value={name} onChangeText={setName} placeholder="New group name" maxLength={40} />
          <Button small variant="secondary" title="Rename" disabled={!name.trim()} onPress={() => run(async () => { await rpc('rename_group', { p_group: groupId, p_name: name }); setName(''); })} />
          <Button small variant="secondary" icon="refresh" title="New invite code" onPress={async () => {
            if (await ask({ title: 'New invite code?', message: 'The old code and links stop working. Members stay in the group.', confirmLabel: 'Make a new code' })) run(() => rpc('reset_invite_code', { p_group: groupId }));
          }} />
          <Button small variant="danger" icon="trash-outline" title="Delete group" onPress={async () => {
            if (await ask({ title: 'Delete this group?', message: 'The group and its tables are gone for everyone. Everyone keeps their own picks and points.', confirmLabel: 'Delete group', danger: true })) {
              run(async () => { await rpc('delete_group', { p_group: groupId }); router.replace('/groups'); });
            }
          }} />
        </Card>
      ) : null}

      <Button variant="ghost" title="Leave group" onPress={async () => {
        if (await ask({ title: 'Leave this group?', message: isHost ? 'You’re the host. The longest-standing member takes over.' : 'You can rejoin with the invite code any time.', confirmLabel: 'Leave', danger: true })) {
          run(async () => { await rpc('leave_group', { p_group: groupId }); router.replace('/groups'); });
        }
      }} />
      <ErrorText error={error} />
      <View style={{ height: space(2), borderRadius: radius.sm }} />
    </View>
  );
}
