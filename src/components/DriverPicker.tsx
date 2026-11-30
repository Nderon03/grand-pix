import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Mono, P, Row } from './ui';
import { DriverTag } from './Broadcast';
import { c, driverCode, font, radius, space, teamColor } from '@/theme/tokens';

export interface Choice { id: string; key: string; label: string; points: number }

/** Type a name: matching drivers come up (alphabetical, never by who's favourite). Or browse all. */
export function DriverPicker<O extends Choice>({ options, teamOf, teamIdOf, busy, onChoose }: { options: O[]; teamOf: (o: O) => string | undefined; teamIdOf?: (o: O) => string | undefined; busy: boolean; onChoose: (o: O) => void }) {
  const [text, setText] = useState('');
  const [browse, setBrowse] = useState(false);
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const t = norm(text);
  const extra = options.filter((o) => ['nobody', 'none'].includes(o.key));
  const named = options.filter((o) => !extra.includes(o));
  const hits = t.length >= 1 ? named.filter((o) => norm(o.label).split(' ').some((w) => w.startsWith(t)) || norm(o.label).startsWith(t) || norm(teamOf(o) ?? '').startsWith(t)).slice(0, 6) : [];
  const exact = named.find((o) => norm(o.label) === t) ?? (hits.length === 1 ? hits[0] : undefined);
  return (
    <View style={{ gap: space(2) }}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Type a driver or team…"
        placeholderTextColor={c.faint}
        autoCorrect={false}
        autoCapitalize="words"
        editable={!busy}
        returnKeyType="done"
        onSubmitEditing={() => { if (exact) onChoose(exact); }}
        accessibilityLabel="Type a driver's name"
        style={{ fontFamily: font.bodySemi, fontSize: 16, color: c.text, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, paddingHorizontal: space(3.5), paddingVertical: space(3) }}
      />
      {hits.length ? (
        <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
          {hits.map((o, i) => (
            <Pressable key={o.id} onPress={() => onChoose(o)} style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(3.5), paddingVertical: space(3), backgroundColor: pressed ? c.raised : c.surface, borderTopWidth: i ? 1 : 0, borderTopColor: c.border })}>
              <View style={{ flex: 1 }}><DriverTag name={o.label} teamId={teamIdOf?.(o)} team={teamOf(o)} /></View>
              <Mono size={12.5} color={c.muted}>+{o.points}</Mono>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }} gap={2}>
        <Pressable onPress={() => setBrowse((b) => !b)} hitSlop={6}>
          <P muted style={{ fontSize: 12.5 }}>{browse ? 'Hide the grid' : `See all ${named.length} drivers`}</P>
        </Pressable>
        {extra.map((o) => (
          <Pressable key={o.id} onPress={() => onChoose(o)} hitSlop={6}>
            <P style={{ fontSize: 12.5, color: c.gold }}>{o.label} (+{o.points})</P>
          </Pressable>
        ))}
      </Row>
      {browse ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {named.map((o) => (
            <Pressable key={o.id} accessibilityLabel={o.label} onPress={() => onChoose(o)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surfaceAlt })}>
              {teamIdOf ? <View style={{ width: 3, height: 16, backgroundColor: teamColor(teamIdOf(o)) }} /> : null}
              {teamIdOf ? <Mono size={13}>{driverCode(o.label)}</Mono> : <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: c.text }}>{o.label}</Text>}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

