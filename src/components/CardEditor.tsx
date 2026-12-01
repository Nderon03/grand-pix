/**
 * The Garage's card editor: livery, helmet design, race number, team-radio line and the driver you
 * back, with a live preview. Anything locked can still be tried on (the preview says what opens it);
 * saving keeps only what you've unlocked.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ARTS, EFFECTS, HELMETS, LIVERIES, NUMBER_ONE_LEVEL, PATTERNS, TAGLINE_MAX, TITLES, EVENT_WHY, isOpen, keepUnlocked, lockedChoices, nextUnlock, titleEarned, tryOnLook, type CardChoices } from '@/lib/cosmetics';
import type { LevelInfo } from '@/lib/progress';
import type { Badge } from '@/lib/badges';
import { useAllDrivers } from '@/lib/data';
import { DriverCard, Helmet } from './DriverCard';
import { CardPattern } from './CardFx';
import { Button, Card, ErrorText, Input, Label, Mono, P, Row } from './ui';
import { c, font, radius, space } from '@/theme/tokens';

export function CardEditor({ name, username, info, streak, badges, allBadges = [], eventTier = 0, saved, onSave }: {
  name: string; username: string; info: LevelInfo; streak: number; badges: Badge[]; allBadges?: Badge[]; eventTier?: number;
  saved: CardChoices; onSave: (choices: CardChoices) => Promise<void>;
}) {
  const [draft, setDraft] = useState<CardChoices>(saved);
  const [num, setNum] = useState(saved.car_number ? String(saved.car_number) : '');
  const [find, setFind] = useState('');
  const [width, setWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const drivers = useAllDrivers();
  const set = (patch: CardChoices) => setDraft((d) => ({ ...d, ...patch }));
  const n = num ? Number(num) : null;
  const numberProblem = num && (!Number.isInteger(n) || n! < 1 || n! > 99) ? 'Pick 1–99' : null;
  const chosen: CardChoices = { ...draft, car_number: numberProblem ? null : n };
  // the preview shows exactly what you picked, locked or not
  const look = { ...tryOnLook(chosen), eventTier: Math.max(1, eventTier) };
  const locked = lockedChoices(chosen, info.level, allBadges, eventTier);
  const toSave = keepUnlocked({ ...chosen, tagline: draft.tagline?.trim() || null }, saved, info.level, allBadges, eventTier);
  const norm = (x: CardChoices) => JSON.stringify(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v ?? null]).sort()));
  const changed = norm(toSave) !== norm(saved);
  const next = nextUnlock(info.level);
  const matches = find.trim().length >= 2 ? (drivers.data ?? []).filter((d) => d.name.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 6) : [];
  const fav = drivers.data?.find((d) => d.id === draft.fav_driver);

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await onSave(toSave);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space(3) }}>
      <View onLayout={(e) => setWidth(Math.min(560, e.nativeEvent.layout.width))} style={{ alignItems: 'center' }}>
        {width ? <DriverCard width={width} name={name} username={username} look={look} info={info} streak={streak} badges={badges} favDriverName={fav?.name} /> : null}
      </View>
      {locked.length ? (
        <View style={{ gap: space(2), backgroundColor: c.pushSoft, borderColor: c.push, borderWidth: 1, borderRadius: radius.md, padding: space(3) }}>
          <Row gap={2}>
            <Ionicons name="eye-outline" size={16} color={c.push} />
            <Text style={{ fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1, color: c.push }}>TRYING IT ON</Text>
          </Row>
          {locked.map((l) => <P key={l.field} style={{ fontSize: 13 }}>{l.name} <Text style={{ color: c.muted }}>· {l.why.startsWith('level') ? 'unlocks at' : l.why.endsWith('badge') ? 'earned with a' : 'earned by'} {l.why}</Text></P>)}
          <Row gap={2} style={{ flexWrap: 'wrap' }}>
            <Button small variant="secondary" icon="arrow-undo" title="Back to my look" onPress={() => { const back = keepUnlocked(chosen, saved, info.level, allBadges, eventTier); setDraft(back); setNum(back.car_number ? String(back.car_number) : ''); }} />
          </Row>
          <P faint style={{ fontSize: 12 }}>Everyone else sees your card without these until you unlock them. Saving keeps your unlocked picks.</P>
        </View>
      ) : null}

      <Card style={{ gap: space(4) }}>
        <View style={{ gap: space(2) }}>
          <Label>Livery</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
            {LIVERIES.map((l) => {
              const locked = l.unlock > info.level;
              const on = look.livery.key === l.key;
              return (
                <Pressable key={l.key} onPress={() => set({ livery: l.key })} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${l.name} livery${locked ? `, locked: tap to try it on (level ${l.unlock})` : ''}`} style={{ alignItems: 'center', gap: 4, opacity: locked && !on ? 0.6 : 1 }}>
                  <View style={{ width: 52, height: 36, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 2, borderColor: on ? (locked ? c.push : c.text) : c.border }}>
                    <Svg width={52} height={36}>
                      <Defs><LinearGradient id={`sw${l.key}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={l.colors[0]} /><Stop offset="1" stopColor={l.colors[1]} /></LinearGradient></Defs>
                      <Rect x={0} y={0} width={52} height={36} fill={`url(#sw${l.key})`} />
                      {l.key === 'chequered' ? Array.from({ length: 24 }, (_, k) => ((k % 6) + Math.floor(k / 6)) % 2 ? <Rect key={k} x={(k % 6) * 9} y={Math.floor(k / 6) * 9} width={9} height={9} fill="#0B0B0E" /> : null) : null}
                      <Rect x={30} y={0} width={5} height={36} fill={l.accent} opacity={0.5} />
                    </Svg>
                    {locked ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' }}><Ionicons name="lock-closed" size={14} color="#fff" /></View> : null}
                  </View>
                  <Text style={{ fontFamily: font.bodySemi, fontSize: 10.5, color: on ? c.text : c.muted }}>{l.name}</Text>
                  {locked ? <Text style={{ fontFamily: font.mono, fontSize: 9, color: on ? c.push : c.faint }}>LVL {l.unlock}</Text> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ gap: space(2) }}>
          <Label>Helmet</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2.5) }}>
            {HELMETS.map((h) => {
              const locked = h.unlock > info.level;
              const on = look.helmet.key === h.key;
              return (
                <Pressable key={h.key} onPress={() => set({ helmet: h.key })} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${h.name} helmet${locked ? `, locked: tap to try it on (level ${h.unlock})` : ''}`} style={{ alignItems: 'center', gap: 4, opacity: locked && !on ? 0.6 : 1 }}>
                  <View style={{ borderRadius: 26, borderWidth: 2, borderColor: on ? c.text : 'transparent', padding: 2 }}>
                    <Helmet name={name} look={{ livery: look.livery, helmet: h }} size={44} />
                    {locked ? <View style={{ position: 'absolute', right: -2, bottom: -2, backgroundColor: c.bg, borderRadius: 9, padding: 2 }}><Ionicons name="lock-closed" size={11} color={c.muted} /></View> : null}
                  </View>
                  <Text style={{ fontFamily: font.bodySemi, fontSize: 10.5, color: on ? c.text : c.muted }}>{h.name}</Text>
                  {locked ? <Text style={{ fontFamily: font.mono, fontSize: 9, color: on ? c.push : c.faint }}>LVL {h.unlock}</Text> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <Choices label="Card art" items={ARTS.map((x) => ({ key: x.key, name: x.name, locked: x.unlock > info.level, why: `LVL ${x.unlock}`, icon: x.key === 'car' ? 'car-sport' : x.key === 'roundel' ? 'disc' : 'happy' }))} value={look.art.key} onPick={(k) => set({ card_art: k })} />
        <Choices
          label="Pattern"
          items={PATTERNS.map((x) => ({ key: x.key, name: x.name, locked: !isOpen(x, info.level, eventTier), why: x.event !== undefined ? '★ CROWN JEWEL' : `LVL ${x.unlock}`, icon: PATTERN_ICON[x.key] ?? 'grid', event: x.event !== undefined }))}
          value={look.pattern.key}
          onPick={(k) => set({ card_pattern: k })}
          preview={(k) => (
            <View style={{ width: 62, height: 36, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: look.livery.colors[0] }}>
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 18, backgroundColor: look.livery.colors[1], opacity: 0.6 }} />
              <CardPattern look={{ ...look, pattern: PATTERNS.find((x) => x.key === k)! }} width={62} height={36} />
            </View>
          )}
        />
        <Choices label="Effect (animated)" items={EFFECTS.map((x) => ({ key: x.key, name: x.name, locked: !isOpen(x, info.level, eventTier), why: x.event !== undefined ? '★ CROWN JEWEL' : `LVL ${x.unlock}`, icon: EFFECT_ICON[x.key] ?? 'sparkles', event: x.event !== undefined }))} value={look.effect.key} onPick={(k) => set({ card_effect: k })} />
        <Choices
          label="Title"
          items={[{ key: '', name: 'No title', locked: false, why: '', icon: 'remove' }, ...TITLES.map((t) => ({ key: t.key, name: t.name, locked: !titleEarned(t, info.level, allBadges, eventTier), why: t.event !== undefined ? '★ CROWN JEWEL' : t.level ? `LVL ${t.level}` : `${t.tier} ${allBadges.find((b) => b.key === t.badge)?.name ?? ''}`, icon: t.event !== undefined ? 'trophy' : 'ribbon', event: t.event !== undefined }))]}
          value={look.title?.key ?? ''}
          onPick={(k) => set({ card_title: k || null })}
        />

        <Row gap={3} style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 96 }}>
            <Input label="Race no." value={num} onChangeText={(t) => setNum(t.replace(/[^0-9]/g, '').slice(0, 2))} placeholder="44" keyboardType="number-pad" maxLength={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Team radio" value={draft.tagline ?? ''} onChangeText={(t) => set({ tagline: t.slice(0, TAGLINE_MAX) })} placeholder="Box box, we're winning this" maxLength={TAGLINE_MAX} />
          </View>
        </Row>
        {numberProblem ? <P style={{ fontSize: 12.5, color: c.caution, marginTop: -space(2) }}>{numberProblem}</P> : null}

        <View style={{ gap: space(2) }}>
          <Label>The driver you back</Label>
          {fav ? (
            <Row gap={2}>
              <Ionicons name="heart" size={14} color={c.primary} />
              <P style={{ flex: 1 }}>{fav.name}</P>
              <Pressable onPress={() => set({ fav_driver: null })} hitSlop={8}><P muted style={{ fontSize: 12.5 }}>Change</P></Pressable>
            </Row>
          ) : (
            <>
              <Input value={find} onChangeText={setFind} placeholder="Type a driver…" />
              {matches.length ? (
                <Row gap={2} style={{ flexWrap: 'wrap' }}>
                  {matches.map((d) => (
                    <Pressable key={d.id} onPress={() => { set({ fav_driver: d.id }); setFind(''); }} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, paddingHorizontal: 10, paddingVertical: 5 }}>
                      <Text style={{ fontFamily: font.bodySemi, fontSize: 12.5, color: c.text }}>{d.name}</Text>
                    </Pressable>
                  ))}
                </Row>
              ) : null}
            </>
          )}
        </View>

        <Row gap={2} style={{ backgroundColor: c.goldSoft, padding: space(3), borderRadius: radius.md, alignItems: 'flex-start' }}>
          <Ionicons name="trophy" size={16} color={c.gold} style={{ marginTop: 2 }} />
          <P style={{ flex: 1, fontSize: 13 }}>
            <Text style={{ fontFamily: font.bodySemi }}>Crown Jewel rewards</Text> (Monaco, Silverstone, Monza, Abu Dhabi):{' '}
            {eventTier ? `your best so far: ${['', 'played one', 'top half', 'top 3', 'a win'][eventTier]}. ` : ''}
            {eventTier < 4 ? `Next: ${['play one', 'finish in the top half', 'finish top 3', 'win one'][eventTier]} for ${['the Crown Jewel pattern', 'Fireworks and silver lights', 'the Big Occasion Driver title and gold lights', 'Champagne, the Crown Jewel Winner title and platinum lights'][eventTier]}.` : 'You’ve won one — everything’s yours.'}
          </P>
        </Row>
        {next ? (
          <Row gap={2} style={{ backgroundColor: c.goldSoft, padding: space(3), borderRadius: radius.md }}>
            <Ionicons name="lock-open-outline" size={16} color={c.gold} />
            <P style={{ flex: 1, fontSize: 13 }}>Level {next.level} unlocks: <Text style={{ fontFamily: font.bodySemi }}>{next.items.join(', ')}</Text></P>
            <Mono size={11} color={c.gold}>{info.level < next.level ? `${(info.toNext).toLocaleString()} XP+` : ''}</Mono>
          </Row>
        ) : <P style={{ fontSize: 13, color: c.gold }}>Everything's unlocked. Legend.</P>}

        <Button title={locked.length ? 'Save my unlocked picks' : 'Save my card'} icon="checkmark" onPress={save} loading={busy} disabled={!changed || !!numberProblem} />
        <ErrorText error={error} />
      </Card>
    </View>
  );
}

const PATTERN_ICON: Record<string, string> = { crown: 'trophy', stripes: 'reorder-three', carbon: 'grid', speed: 'speedometer', kerb: 'flag', hex: 'apps', circuit: 'git-merge', grid: 'list', flag: 'flag' };
const EFFECT_ICON: Record<string, string> = { fireworks: 'sparkles', champagne: 'wine', none: 'remove', shimmer: 'sunny', streaks: 'flash', rain: 'rainy', glow: 'radio-button-on', sparks: 'sparkles' };

/** A row of options; locked ones show what opens them. */
function Choices({ label, items, value, onPick, preview }: { label: string; items: { key: string; name: string; locked: boolean; why: string; icon: string; event?: boolean }[]; value: string; onPick: (key: string) => void; preview?: (key: string) => React.ReactNode }) {
  return (
    <View style={{ gap: space(2) }}>
      <Label>{label}</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
        {items.map((it) => {
          const on = value === it.key;
          return (
            <Pressable key={it.key || 'none'} onPress={() => onPick(it.key)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: it.locked }} accessibilityLabel={`${it.name}${it.locked ? `, locked: tap to try it on (unlocks with ${it.why})` : ''}`}
              style={{ alignItems: 'center', gap: 4, width: 78, paddingVertical: space(2), borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? (it.locked ? c.push : c.text) : it.event ? `${c.gold}99` : c.border, backgroundColor: it.event ? c.goldSoft : c.surfaceAlt, opacity: it.locked && !on ? 0.6 : 1 }}>
              <View>
                {preview ? preview(it.key) : <Ionicons name={it.icon as never} size={18} color={on ? c.text : c.muted} />}
                {it.locked ? <View style={{ position: 'absolute', right: preview ? -4 : -9, top: preview ? -4 : -6, backgroundColor: c.bg, borderRadius: 9, padding: 2 }}><Ionicons name="lock-closed" size={10} color={on ? c.push : c.muted} /></View> : null}
              </View>
              <Text style={{ fontFamily: font.bodySemi, fontSize: 10.5, color: on ? c.text : c.muted, textAlign: 'center' }} numberOfLines={2}>{it.name}</Text>
              {it.locked || it.event ? <Text style={{ fontFamily: font.mono, fontSize: 9, color: it.event ? c.gold : on ? c.push : c.faint, textAlign: 'center' }} numberOfLines={1}>{it.event ? '★ CROWN JEWEL' : it.why}</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

