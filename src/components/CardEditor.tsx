/**
 * The Garage's card editor, in tabs: Art (helmet / car / roundel and the design painted on it),
 * Colours, Scene (background + moving effect), Title and Details, every option a real preview. Anything locked can still be tried on (the preview says what opens it);
 * saving keeps only what you've unlocked.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { occasion } from '@/lib/occasions';
import { ARTS, MATERIALS, materialFor, EFFECTS, HELMETS, LIVERIES, NUMBER_ONE_LEVEL, PATTERNS, TAGLINE_MAX, TITLES, EVENT_WHY, isOpen, keepUnlocked, lockedChoices, nextUnlock, titleEarned, tryOnLook, type CardChoices, type Look } from '@/lib/cosmetics';
import type { LevelInfo } from '@/lib/progress';
import type { Badge } from '@/lib/badges';
import { useAllDrivers } from '@/lib/data';
import { DriverCard } from './DriverCard';
import { CardEffect, CardPattern } from './CardFx';
import { Car, Helmet, Roundel } from './Art';
import { Button, Card, ErrorText, Input, Label, Mono, P, Row } from './ui';
import { c, font, radius, space } from '@/theme/tokens';

export function CardEditor({ name, username, info, streak, allBadges = [], showcase = [], eventTier = 0, occasions = [], saved, onSave }: {
  name: string; username: string; info: LevelInfo; streak: number; allBadges?: Badge[]; eventTier?: number;
  /** the badges you show on your card (keys, up to SHOWCASE_MAX) */
  showcase?: string[];
  /** the real weekends you've played that open limited items (lib/occasions) */
  occasions?: { key: string; tier: string }[];
  saved: CardChoices; onSave: (choices: CardChoices, showcase: string[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<CardChoices>(saved);
  const [num, setNum] = useState(saved.car_number ? String(saved.car_number) : '');
  const [find, setFind] = useState('');
  const [width, setWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [tab, setTab] = useState<Tab>('art');
  const [shown, setShown] = useState<string[]>(showcase.filter((k) => allBadges.some((b) => b.key === k && b.tier)));
  const badges = shown.map((k) => allBadges.find((b) => b.key === k)).filter((b): b is Badge => !!b && !!b.tier);
  const toggleBadge = (key: string) => setShown((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key].slice(-SHOWCASE_MAX)));
  // a level you're previewing from the cabinet (your art in that level's finish), or null for yours
  const [peek, setPeek] = useState<number | null>(null);
  const drivers = useAllDrivers();
  const set = (patch: CardChoices) => setDraft((d) => ({ ...d, ...patch }));
  const n = num ? Number(num) : null;
  const numberProblem = num && (!Number.isInteger(n) || n! < 1 || n! > 99) ? 'Pick 1–99' : null;
  const chosen: CardChoices = { ...draft, car_number: numberProblem ? null : n };
  // the preview shows exactly what you picked, locked or not
  // tried-on picks show as chosen; the metal and finish are your real level's
  const look = { ...tryOnLook(chosen), eventTier: Math.max(1, eventTier), level: peek ?? info.level };
  const mine = { ...look, level: info.level };
  const peeking = peek ? MATERIALS.find((x) => x.m.key === materialFor(peek).key) ?? null : null;
  const earned = [...allBadges, ...occasions];
  const locked = lockedChoices(chosen, info.level, earned, eventTier);
  const toSave = keepUnlocked({ ...chosen, tagline: draft.tagline?.trim() || null }, saved, info.level, earned, eventTier);
  const norm = (x: CardChoices) => JSON.stringify(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v ?? null]).sort()));
  const changed = norm(toSave) !== norm(saved) || shown.join() !== showcase.filter((k) => allBadges.some((b) => b.key === k && b.tier)).join();
  const next = nextUnlock(info.level);
  const matches = find.trim().length >= 2 ? (drivers.data ?? []).filter((d) => d.name.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 6) : [];
  const fav = drivers.data?.find((d) => d.id === draft.fav_driver);

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await onSave(toSave, shown);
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
      {locked.length || peeking ? (
        <View style={{ gap: space(2), backgroundColor: c.pushSoft, borderColor: c.push, borderWidth: 1, borderRadius: radius.md, padding: space(3) }}>
          <Row gap={2}>
            <Ionicons name="eye-outline" size={16} color={c.push} />
            <Text style={{ fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1, color: c.push }}>TRYING IT ON</Text>
          </Row>
          {peeking ? <P style={{ fontSize: 13 }}>Your {look.art.key === 'car' ? 'car' : look.art.key === 'roundel' ? 'roundel' : 'helmet'} in {peeking.m.name.toLowerCase()} <Text style={{ color: c.muted }}>· {peeking.from > info.level ? `unlocks at level ${peeking.from}` : `from level ${peeking.from}`}</Text></P> : null}
          {locked.map((l) => <P key={l.field} style={{ fontSize: 13 }}>{l.name} <Text style={{ color: c.muted }}>· {l.why.startsWith('level') ? 'unlocks at' : l.why.endsWith('badge') ? 'earned with a' : 'earned by'} {l.why}</Text></P>)}
          <Row gap={2} style={{ flexWrap: 'wrap' }}>
            <Button small variant="secondary" icon="arrow-undo" title="Back to my look" onPress={() => { const back = keepUnlocked(chosen, saved, info.level, earned, eventTier); setPeek(null); setDraft(back); setNum(back.car_number ? String(back.car_number) : ''); }} />
          </Row>
          <P faint style={{ fontSize: 12 }}>Everyone else sees your card without these until you unlock them. Saving keeps your unlocked picks.</P>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: space(1.5) }} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
              style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: space(2.5), borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surface }}>
              <Ionicons name={t.icon as never} size={18} color={on ? c.text : c.muted} />
              <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: on ? c.text : c.muted }}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Card style={{ gap: space(4) }}>
        {tab === 'art' ? (
          <>
            <Section title="Show on your card">
              <Grid cols={3}>
                {ARTS.map((x) => {
                  const lk = { ...look, art: x };
                  return (
                    <Tile key={x.key} name={x.name} on={look.art.key === x.key} locked={x.unlock > info.level} why={`LVL ${x.unlock}`} onPress={() => set({ card_art: x.key })} height={84}>
                      <ArtPreview look={lk} name={name} big />
                    </Tile>
                  );
                })}
              </Grid>
            </Section>
            <Section title="Finish cabinet" hint={`${look.art.key === 'car' ? 'Your car gets a finer finish as you level up, and faster: wheels spin from silver, sparks fly at gold, light runs down it when jewelled, and the wingtips trail light at diamond.' : 'Your art takes a finer metal every couple of levels, with gems and sparkle at the top.'} Tap one to see it on your card.`}>
              <Grid cols={3}>
                {MATERIALS.map((x) => {
                  const got = info.level >= x.from;
                  const now = materialFor(info.level).key === x.m.key;
                  const viewing = peeking ? peeking.m.key === x.m.key : now;
                  return (
                    <Pressable key={x.from} onPress={() => setPeek(now ? null : x.from)} accessibilityRole="button" accessibilityLabel={`Preview the ${x.m.name} finish`} style={{ alignItems: 'center', gap: 2, padding: space(1.5), borderRadius: radius.md, borderWidth: viewing ? 2 : 1, borderColor: viewing ? (now ? c.gold : c.push) : c.border, backgroundColor: c.surfaceAlt, opacity: got || viewing ? 1 : 0.6 }}>
                      <View style={{ height: 58, justifyContent: 'center' }}><ArtPreview look={{ ...mine, level: now ? info.level : x.from }} name={name} /></View>
                      <Text style={{ fontFamily: font.bodySemi, fontSize: 11.5, color: c.text, textAlign: 'center' }} numberOfLines={2}>{x.m.name}</Text>
                      <Text style={{ fontFamily: font.mono, fontSize: 11, color: now ? c.gold : viewing ? c.push : c.faint }}>{now ? 'YOURS NOW' : viewing ? 'PREVIEWING' : got ? 'EARNED' : `LVL ${x.from}`}</Text>
                    </Pressable>
                  );
                })}
              </Grid>
            </Section>
            <Section title={`${look.art.name === 'Race number' ? 'Roundel' : look.art.name} design`} hint={`Your design is painted on your ${look.art.key === 'car' ? 'car' : look.art.key === 'roundel' ? 'roundel' : 'helmet'}, in your livery's colours.`}>
              <Grid cols={4}>
                {HELMETS.map((h) => (
                  <Tile key={h.key} name={h.name} on={look.helmet.key === h.key} locked={h.unlock > info.level} why={`LVL ${h.unlock}`} onPress={() => set({ helmet: h.key })} height={56}>
                    <ArtPreview look={{ ...look, helmet: h }} name={name} />
                  </Tile>
                ))}
              </Grid>
            </Section>
          </>
        ) : null}

        {tab === 'colours' ? (
          <Section title="Livery" hint="Your colours, everywhere: the card, your art and your helmet in every list.">
            <Grid cols={4}>
              {LIVERIES.map((l) => (
                <Tile key={l.key} name={l.name} on={look.livery.key === l.key} locked={!isOpen(l, info.level, eventTier, earned)} why={l.occasion ? '★ LIMITED' : `LVL ${l.unlock}`} event={!!l.occasion} onPress={() => set({ livery: l.key })} height={56}>
                  <ArtPreview look={{ ...look, livery: l }} name={name} />
                </Tile>
              ))}
            </Grid>
          </Section>
        ) : null}

        {tab === 'scene' ? (
          <>
            <Section title="Background">
              <Grid cols={4}>
                {PATTERNS.map((x) => (
                  <Tile key={x.key} name={x.name} on={look.pattern.key === x.key} locked={!isOpen(x, info.level, eventTier, earned)} why={x.occasion ? '★ LIMITED' : x.event !== undefined ? '★ EVENT' : `LVL ${x.unlock}`} event={x.event !== undefined || !!x.occasion} onPress={() => set({ card_pattern: x.key })} height={48}>
                    <MiniCard look={{ ...look, pattern: x, effect: EFFECTS[0] }} />
                  </Tile>
                ))}
              </Grid>
            </Section>
            <Section title="Effect" hint="These move on your card (they stay still if your phone asks for less motion).">
              <Grid cols={4}>
                {EFFECTS.map((x) => (
                  <Tile key={x.key} name={x.name} on={look.effect.key === x.key} locked={!isOpen(x, info.level, eventTier, earned)} why={x.occasion ? '★ LIMITED' : x.event !== undefined ? '★ EVENT' : `LVL ${x.unlock}`} event={x.event !== undefined || !!x.occasion} onPress={() => set({ card_effect: x.key })} height={48}>
                    <MiniCard look={{ ...look, effect: x }} />
                  </Tile>
                ))}
              </Grid>
            </Section>
            <CrownInfo eventTier={eventTier} />
          </>
        ) : null}

        {tab === 'title' ? (
          <Section title="Title" hint="Shown under your name. Earned with badges, levels and Crown Jewels.">
            <View style={{ gap: space(2) }}>
              {[null, ...TITLES].map((t) => {
                const on = (look.title?.key ?? null) === (t?.key ?? null);
                const lockedT = t ? !titleEarned(t, info.level, earned, eventTier) : false;
                const why = !t ? '' : t.occasion ? occasion(t.occasion)?.how ?? '' : t.event !== undefined ? EVENT_WHY[t.event] : t.level ? `level ${t.level}` : `${t.tier} ${allBadges.find((b) => b.key === t.badge)?.name ?? ''} badge`;
                return (
                  <Pressable key={t?.key ?? 'none'} onPress={() => set({ card_title: t?.key ?? null })} accessibilityRole="button" accessibilityState={{ selected: on }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? (lockedT ? c.push : c.text) : t?.event !== undefined && t ? `${c.gold}99` : c.border, backgroundColor: c.surfaceAlt, opacity: lockedT && !on ? 0.6 : 1 }}>
                    <View style={{ flex: 1, gap: 4, alignItems: 'flex-start' }}>
                      {t ? (
                        <View style={{ borderWidth: 1, borderColor: c.gold, backgroundColor: 'rgba(11,11,14,0.55)', paddingHorizontal: 7, paddingVertical: 2, transform: [{ skewX: '-12deg' }] }}>
                          <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: c.gold }}>★ {t.name.toUpperCase()}</Text>
                        </View>
                      ) : <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: c.muted }}>No title</Text>}
                      {lockedT ? <Row gap={1}><Ionicons name="lock-closed" size={10} color={on ? c.push : c.faint} /><Text style={{ fontFamily: font.body, fontSize: 11.5, color: on ? c.push : c.faint }}>Earned by {why.replace(/^level/, 'reaching level').replace(/badge$/, 'badge')}</Text></Row> : null}
                    </View>
                    {!lockedT && t ? <Ionicons name="checkmark-circle" size={16} color={on ? c.good : c.faint} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Section>
        ) : null}

        {tab === 'badges' ? (
          <Section title="Badges on your card" hint={`Tap up to ${SHOWCASE_MAX} earned badges to show them on your card, your profile and your card peek. A fourth replaces the oldest.`}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
              {[...allBadges].sort((a, b) => Number(!!b.tier) - Number(!!a.tier)).map((b) => {
                const on = shown.includes(b.key);
                return (
                  <Pressable key={b.key} disabled={!b.tier} onPress={() => toggleBadge(b.key)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !b.tier }}
                    accessibilityLabel={`${b.name}${b.tier ? `, ${b.tier}` : ', not earned yet'}${on ? ', on your card' : ''}`}
                    style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: on ? c.surface : c.surfaceAlt, borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? b.color : b.tier ? `${b.color}66` : c.border, padding: space(2.5), gap: 3, opacity: b.tier ? 1 : 0.5 }}>
                    <Row gap={2}>
                      <Ionicons name={b.icon as never} size={16} color={b.tier ? b.color : c.faint} />
                      <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: c.text, flex: 1 }} numberOfLines={1}>{b.name}</Text>
                      {b.tier ? <Ionicons name={on ? 'checkmark-circle' : 'add-circle-outline'} size={16} color={on ? c.good : c.faint} /> : <Ionicons name="lock-closed" size={12} color={c.faint} />}
                    </Row>
                    <Text style={{ fontFamily: font.body, fontSize: 11.5, color: c.muted }} numberOfLines={1}>{b.tier ? `${b.tier} · ` : ''}{b.progress}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ fontFamily: font.mono, fontSize: 11, color: c.faint }}>{shown.length}/{SHOWCASE_MAX} ON YOUR CARD</Text>
          </Section>
        ) : null}

        {tab === 'details' ? (
          <>
            <Row gap={3} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 96 }}>
                <Input label="Race no." value={num} onChangeText={(t) => setNum(t.replace(/[^0-9]/g, '').slice(0, 2))} placeholder="44" keyboardType="number-pad" maxLength={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Team radio" value={draft.tagline ?? ''} onChangeText={(t) => set({ tagline: t.slice(0, TAGLINE_MAX) })} placeholder="Box box, we're winning this" maxLength={TAGLINE_MAX} />
              </View>
            </Row>
            {numberProblem ? <P style={{ fontSize: 12.5, color: c.caution, marginTop: -space(2) }}>{numberProblem}</P> : <P faint style={{ fontSize: 12, marginTop: -space(2) }}>Number 1 is for Legends (level {NUMBER_ONE_LEVEL}).</P>}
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
          </>
        ) : null}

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

type Tab = 'art' | 'colours' | 'scene' | 'title' | 'badges' | 'details';
const SHOWCASE_MAX = 3;
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'art', label: 'Art', icon: 'brush' },
  { key: 'colours', label: 'Colours', icon: 'color-palette' },
  { key: 'scene', label: 'Scene', icon: 'image' },
  { key: 'title', label: 'Title', icon: 'ribbon' },
  { key: 'badges', label: 'Badges', icon: 'medal' },
  { key: 'details', label: 'Details', icon: 'create' },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(2) }}>
      <Label>{title}</Label>
      {hint ? <P faint style={{ fontSize: 12, marginTop: -space(1) }}>{hint}</P> : null}
      {children}
    </View>
  );
}

/** how wide each tile is, so previews can size themselves to fit */
const TileWidth = React.createContext(80);

/** Tiles in columns; on narrow phones it drops columns so nothing is cramped (tiles stay ≥ 76px). */
function Grid({ cols, children }: { cols: number; children: React.ReactNode }) {
  const [w, setW] = useState(0);
  const gap = space(2);
  const fit = w ? Math.max(2, Math.min(cols, Math.floor((w + gap) / (76 + gap)))) : cols;
  const tileW = w ? Math.floor((w - gap * (fit - 1)) / fit) : 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      <TileWidth.Provider value={tileW}>
        {tileW ? React.Children.map(children, (ch) => <View style={{ width: tileW }}>{ch}</View>) : null}
      </TileWidth.Provider>
    </View>
  );
}

/** One option: a real preview, its name, and (if locked) what opens it. Locked ones can still be tried on. */
function Tile({ name, on, locked, why, event, onPress, height, children }: { name: string; on: boolean; locked: boolean; why: string; event?: boolean; onPress: () => void; height: number; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${name}${locked ? `, locked: tap to try it on (${why})` : ''}`}
      style={({ pressed }) => ({ borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? (locked ? c.push : c.text) : event ? `${c.gold}99` : c.border, backgroundColor: event ? c.goldSoft : c.surfaceAlt, padding: space(1.5), gap: 4, alignItems: 'center', opacity: locked && !on ? 0.62 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ height, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: on ? c.text : c.muted, textAlign: 'center' }} numberOfLines={1}>{name}</Text>
      {locked || event ? (
        <Row gap={1}>
          {locked ? <Ionicons name="lock-closed" size={9} color={on ? c.push : c.faint} /> : null}
          <Text style={{ fontFamily: font.mono, fontSize: 11, color: event ? c.gold : on ? c.push : c.faint }} numberOfLines={1}>{why}</Text>
        </Row>
      ) : null}
      {on ? <View style={{ position: 'absolute', top: 4, right: 4 }}><Ionicons name="checkmark-circle" size={15} color={locked ? c.push : c.good} /></View> : null}
    </Pressable>
  );
}

/** Your chosen art (helmet / car / roundel) in a given look, sized for a tile. */
function ArtPreview({ look, name, big }: { look: Look; name: string; big?: boolean }) {
  const room = React.useContext(TileWidth) - space(3);
  const k = look.art.key;
  if (k === 'car') return <Car look={look} width={Math.min(big ? 104 : 74, room)} />;
  if (k === 'roundel') return <Roundel look={look} label={name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')} size={Math.min(big ? 64 : 48, room)} />;
  return <Helmet name={name} look={look} size={Math.min(big ? 78 : 54, room)} backdrop={false} />;
}

/** A tiny card: your livery with a background and (moving) effect. */
function MiniCard({ look }: { look: Look }) {
  const w = Math.min(74, React.useContext(TileWidth) - space(3));
  const h = Math.round(w * 0.62);
  return (
    <View style={{ width: w, height: h, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: look.livery.colors[1] }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.55, backgroundColor: look.livery.colors[0], opacity: 0.85 }} />
      <CardPattern look={look} width={w} height={h} />
      <CardEffect look={look} width={w} height={h} />
    </View>
  );
}

/** How Crown Jewel rewards work, and what's next for you. */
function CrownInfo({ eventTier }: { eventTier: number }) {
  return (
    <Row gap={2} style={{ backgroundColor: c.goldSoft, padding: space(3), borderRadius: radius.md, alignItems: 'flex-start' }}>
      <Ionicons name="trophy" size={16} color={c.gold} style={{ marginTop: 2 }} />
      <P style={{ flex: 1, fontSize: 13 }}>
        <Text style={{ fontFamily: font.bodySemi }}>Crown Jewel rewards</Text> (Monaco, Silverstone, Monza, Abu Dhabi):{' '}
        {eventTier ? `your best so far: ${['', 'played one', 'top half', 'top 3', 'a win'][eventTier]}. ` : ''}
        {eventTier < 4 ? `Next: ${['play one', 'finish in the top half', 'finish top 3', 'win one'][eventTier]} for ${['the Crown Jewel background', 'Fireworks and silver lights', 'the Big Occasion Driver title and gold lights', 'Champagne, the Crown Jewel Winner title and platinum lights'][eventTier]}.` : 'You’ve won one. Everything’s yours.'}
      </P>
    </Row>
  );
}

