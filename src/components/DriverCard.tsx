/**
 * The driver card: what everyone sees when they open your profile. Your livery as the background,
 * your helmet design, your race number, your team-radio line, the driver you back, your level and
 * the badges you chose — framed in your level's border. Drawn with SVG so it looks the same everywhere.
 */
import React, { useId, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { PixMark } from './Logo';
import { CardEffect, CardPattern } from './CardFx';
import { Car, Helmet, Roundel } from './Art';
import type { Look } from '@/lib/cosmetics';
import { BORDER_COLOR, type LevelInfo } from '@/lib/progress';
import type { Badge } from '@/lib/badges';
import { c, font, radius, space } from '@/theme/tokens';

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');

export { Helmet } from './Art';
import { Morph } from './Morph';
import { TierFrame, tierFor, type Tier } from './TierFrame';
import { TierUp } from './TierUp';
import { Tilt } from './Tilt';

/** The card's background: the livery as a diagonal gradient with racing stripes, or a chequered flag for a Legend. */
function Livery({ look, width, height }: { look: Look; width: number; height: number }) {
  if (!look.livery.cycle) return <View style={{ position: 'absolute', left: 0, top: 0 }}><LiveryFill look={look} width={width} height={height} /></View>;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width, height }}>
      <Morph pairs={look.livery.cycle}>{(colors) => <LiveryFill look={{ ...look, livery: { ...look.livery, colors } }} width={width} height={height} />}</Morph>
    </View>
  );
}

function LiveryFill({ look, width, height }: { look: Look; width: number; height: number }) {
  const id = useSvgId();
  const [a, b] = look.livery.colors;
  const chequered = look.livery.key === 'chequered';
  const sq = 22;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={chequered ? '#1A1B22' : a} /><Stop offset="1" stopColor={chequered ? '#07070A' : b} /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#l${id})`} />
      {chequered
        ? Array.from({ length: Math.ceil(width / sq) * Math.ceil(height / sq) }, (_, k) => {
            const cols = Math.ceil(width / sq);
            const x = (k % cols) * sq;
            const y = Math.floor(k / cols) * sq;
            return (k % cols + Math.floor(k / cols)) % 2 ? <Rect key={k} x={x} y={y} width={sq} height={sq} fill="#F2F2F5" opacity={0.08 + 0.1 * (x / width)} /> : null;
          })
        : null}
    </Svg>
  );
}

export interface DriverCardProps {
  name: string;
  username: string;
  look: Look;
  info: LevelInfo;
  streak?: number;
  badges?: Badge[];
  favDriverName?: string | null;
  width: number;
  /** play the tier-up: the frame of this (old) tier breaks and the card's own slams on */
  tierUp?: Tier;
}

export function DriverCard({ name, username, look, info, streak = 0, badges = [], favDriverName, width, tierUp }: DriverCardProps) {
  const height = Math.round(width * 0.66);
  const light = look.livery.key === 'silver_arrow' || look.livery.key === 'gold_rush' || look.livery.key === 'papaya';
  const ink = light ? '#0B0B0E' : '#FFFFFF';
  const soft = light ? 'rgba(11,11,14,0.7)' : 'rgba(255,255,255,0.75)';
  const frame = info.border === 'none' ? 'rgba(255,255,255,0.12)' : BORDER_COLOR[info.border];
  // readable on any livery or pattern
  const shadow = light ? { textShadowColor: 'rgba(255,255,255,0.55)', textShadowRadius: 6 } : { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };
  // the car is wide: it gets its own row so your name keeps its space on any screen
  const wide = look.art.key === 'car';
  const pad = space(4);
  const artW = wide ? 0 : look.art.key === 'roundel' ? Math.round(height * 0.38) : Math.round(height * 0.46);
  const nameRoom = width - pad * 2 - (wide ? 0 : artW + space(3));
  // the display font is wide: ~0.62em a letter in capitals. Long names get two lines rather than '…'
  const oneLine = Math.min(30, width * 0.075, nameRoom / (Math.max(4, name.length) * 0.62));
  const twoLines = oneLine < 17;
  const nameSize = twoLines ? Math.max(15, Math.min(22, (nameRoom * 2) / (name.length * 0.62))) : oneLine;
  const draw = (lk: Look) => (wide ? <Car look={lk} width={Math.round(Math.min(width * 0.5, height * 1.05))} />
    : lk.art.key === 'roundel' ? <Roundel look={lk} label={initials(name)} size={artW} />
    : <Helmet name={name} look={lk} size={artW} backdrop={false} />);
  const tier = tierFor(info.level, info.legendLaps);
  const [swapped, setSwapped] = useState(!tierUp);
  const under = swapped ? tier : tierUp!;
  const art = (
    <View style={{ alignSelf: 'flex-start' }}>
      {look.livery.cycle ? <Morph pairs={look.livery.cycle}>{(colors) => draw({ ...look, livery: { ...look.livery, colors } })}</Morph> : draw(look)}
      {streak >= 2 ? (
        <View style={{ position: 'absolute', right: -6, top: -4, backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: 5, paddingVertical: 1, flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1.5, borderColor: '#0B0B0E' }}>
          <Ionicons name="flame" size={11} color="#fff" />
          <Text style={{ fontFamily: font.mono, fontSize: 11, color: '#fff' }}>{streak}</Text>
        </View>
      ) : null}
    </View>
  );
  const who = (
    <View style={{ flex: wide ? undefined : 1, minWidth: 0 }}>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: nameSize, lineHeight: nameSize * 1.05, color: ink, textTransform: 'uppercase', ...shadow }} numberOfLines={twoLines ? 2 : 1}>{name}</Text>
      <Text style={{ fontFamily: font.mono, fontSize: 11.5, color: soft, ...shadow }} numberOfLines={1}>@{username}</Text>
      {look.title ? (
        <View style={{ alignSelf: 'flex-start', marginTop: 4, borderWidth: 1, borderColor: c.gold, backgroundColor: 'rgba(11,11,14,0.6)', paddingHorizontal: 6, paddingVertical: 1, transform: [{ skewX: '-12deg' }] }}>
          <Text style={{ fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1, color: c.gold }} numberOfLines={1}>★ {look.title.name.toUpperCase()}</Text>
        </View>
      ) : null}
      {look.tagline && !((wide || twoLines) && width < 380) ? <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: ink, marginTop: 4, fontStyle: 'italic', ...shadow }} numberOfLines={wide ? 1 : 2}>“{look.tagline}”</Text> : null}
    </View>
  );
  return (
    <Tilt width={width} height={height} radius={radius.xl} tier={tier}>
    <View
      accessible
      accessibilityLabel={`${name}'s driver card. ${info.title}${look.number ? `, number ${look.number}` : ''}${look.tagline ? `. "${look.tagline}"` : ''}`}
      style={{ width, height, borderRadius: radius.xl, overflow: 'hidden' }}
    >
      <Livery look={look} width={width} height={height} />
      <CardPattern look={look} width={width} height={height} />
      <CardEffect look={look} width={width} height={height} />
      <TierFrame tier={under} layer="under" width={width} height={height} radius={radius.xl} />
      {/* the big race number, painted on the side */}
      {look.number ? (
        <Text style={{ position: 'absolute', right: space(3), bottom: -height * 0.12, fontFamily: font.displayHeavy, fontSize: height * 0.62, color: ink, opacity: 0.16, fontStyle: 'italic' }}>{look.number}</Text>
      ) : null}
      <View style={{ flex: 1, padding: space(4), justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <PixMark size={20} tile={light ? '#0B0B0E' : undefined} />
            <View style={{ backgroundColor: frame, paddingHorizontal: 8, paddingVertical: 2, transform: [{ skewX: '-12deg' }] }}>
              <Text style={{ fontFamily: font.bodySemi, fontSize: 10.5, letterSpacing: 1, color: info.border === 'none' ? '#fff' : c.onGold }}>
                {info.title.toUpperCase()}{info.legendLaps ? ` ★${info.legendLaps}` : ''}
              </Text>
            </View>
          </View>
          {look.number ? (
            <View style={{ borderWidth: 2, borderColor: ink, paddingHorizontal: 8, paddingVertical: 1, transform: [{ skewX: '-12deg' }] }}>
              <Text style={{ fontFamily: font.displayHeavy, fontSize: 20, color: ink }}>{look.number}</Text>
            </View>
          ) : null}
        </View>

        {wide ? (
          <View style={{ gap: space(1) }}>
            {who}
            {art}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            {art}
            {who}
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(2) }}>
          <View style={{ flexDirection: 'row', gap: 6, flexShrink: 1 }}>
            {badges.map((bd) => (
              <View key={bd.key} accessibilityLabel={`${bd.name}, ${bd.tier}`} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(11,11,14,0.55)', borderWidth: 1.5, borderColor: bd.color, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={bd.icon as never} size={14} color={bd.color} />
              </View>
            ))}
          </View>
          {favDriverName ? (
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 0.6, color: soft, textTransform: 'uppercase', flexShrink: 1, textAlign: 'right', ...shadow }} numberOfLines={1}>Backs {favDriverName}</Text>
          ) : null}
        </View>
      </View>
      {tierUp ? null : <TierFrame tier={tier} layer="over" width={width} height={height} radius={radius.xl} />}
    </View>
    {tierUp ? <TierUp from={tierUp} to={tier} width={width} height={height} radius={radius.xl} onSwap={() => setSwapped(true)} /> : null}
    </Tilt>
  );
}
