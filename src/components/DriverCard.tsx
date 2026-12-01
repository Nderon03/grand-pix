/**
 * The driver card: what everyone sees when they open your profile. Your livery as the background,
 * your helmet design, your race number, your team-radio line, the driver you back, your level and
 * the badges you chose — framed in your level's border. Drawn with SVG so it looks the same everywhere.
 */
import React, { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { PixMark } from './Logo';
import { Car, CardEffect, CardPattern, Roundel } from './CardFx';
import type { Look } from '@/lib/cosmetics';
import { BORDER_COLOR, type LevelInfo } from '@/lib/progress';
import type { Badge } from '@/lib/badges';
import { c, font, radius, space } from '@/theme/tokens';

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');

/** A helmet in your livery with your design on it, side-on-ish: shell, design, visor with your initials. */
export function Helmet({ name, look, size = 56 }: { name: string; look: Pick<Look, 'livery' | 'helmet'>; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.livery.colors;
  const acc = look.livery.accent;
  const d = look.helmet.key;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`${name}'s helmet`}>
      <Defs>
        <ClipPath id={`h${id}`}><Circle cx={50} cy={50} r={49} /></ClipPath>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
      </Defs>
      <G clipPath={`url(#h${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#g${id})`} />
        {d === 'stripe' ? <Rect x={0} y={26} width={100} height={12} fill={acc} opacity={0.9} /> : null}
        {d === 'split' ? <Rect x={50} y={0} width={50} height={100} fill={b} /> : null}
        {d === 'split' ? <Rect x={47} y={0} width={6} height={100} fill={acc} /> : null}
        {d === 'arrow' ? <Polygon points="0,10 50,40 100,10 100,24 50,54 0,24" fill={acc} opacity={0.9} /> : null}
        {d === 'star' ? <Polygon points="50,6 57,24 76,24 61,35 67,53 50,42 33,53 39,35 24,24 43,24" fill={acc} /> : null}
        {d === 'halo' ? <Circle cx={50} cy={50} r={40} stroke={acc} strokeWidth={6} fill="none" /> : null}
        {d === 'crown' ? <Polygon points="22,36 30,12 42,28 50,8 58,28 70,12 78,36" fill={acc} /> : null}
        {d === 'chequer'
          ? Array.from({ length: 25 }, (_, k) => ((k % 5) + Math.floor(k / 5)) % 2 ? <Rect key={k} x={(k % 5) * 20} y={Math.floor(k / 5) * 20 - 40} width={20} height={20} fill={acc === '#E8412C' ? '#0B0B0E' : acc} opacity={0.85} /> : null)
          : null}
        {/* the visor */}
        <Rect x={14} y={54} width={72} height={22} rx={11} fill="#0B0B0E" opacity={0.92} />
        <Path d="M20 58 H58" stroke="#FFFFFF" strokeOpacity={0.25} strokeWidth={3} strokeLinecap="round" />
        <SvgText x={50} y={71} fontSize={13} fontWeight="bold" fill={acc === '#14151B' ? a : acc} textAnchor="middle">{initials(name)}</SvgText>
      </G>
      <Circle cx={50} cy={50} r={48.5} stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={1.5} fill="none" />
    </Svg>
  );
}

/** The card's background: the livery as a diagonal gradient with racing stripes, or a chequered flag for a Legend. */
function Livery({ look, width, height }: { look: Look; width: number; height: number }) {
  const id = useSvgId();
  const [a, b] = look.livery.colors;
  const chequered = look.livery.key === 'chequered';
  const sq = 22;
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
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
}

export function DriverCard({ name, username, look, info, streak = 0, badges = [], favDriverName, width }: DriverCardProps) {
  const height = Math.round(width * 0.66);
  const light = look.livery.key === 'silver_arrow' || look.livery.key === 'gold_rush' || look.livery.key === 'papaya';
  const ink = light ? '#0B0B0E' : '#FFFFFF';
  const soft = light ? 'rgba(11,11,14,0.7)' : 'rgba(255,255,255,0.75)';
  const frame = info.border === 'none' ? 'rgba(255,255,255,0.12)' : BORDER_COLOR[info.border];
  return (
    <View
      accessible
      accessibilityLabel={`${name}'s driver card. ${info.title}${look.number ? `, number ${look.number}` : ''}${look.tagline ? `. "${look.tagline}"` : ''}`}
      style={{ width, height, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 3, borderColor: frame }}
    >
      <Livery look={look} width={width} height={height} />
      <CardPattern look={look} width={width} height={height} />
      <CardEffect look={look} width={width} height={height} />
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

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View>
            {look.art.key === 'car' ? <Car look={look} width={Math.round(width * 0.46)} />
              : look.art.key === 'roundel' ? <Roundel look={look} label={initials(name)} size={Math.round(height * 0.38)} />
              : <Helmet name={name} look={look} size={Math.round(height * 0.36)} />}
            {streak >= 2 ? (
              <View style={{ position: 'absolute', right: -6, top: -4, backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: 5, paddingVertical: 1, flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1.5, borderColor: '#0B0B0E' }}>
                <Ionicons name="flame" size={11} color="#fff" />
                <Text style={{ fontFamily: font.mono, fontSize: 11, color: '#fff' }}>{streak}</Text>
              </View>
            ) : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: Math.min(30, width * 0.075), color: ink, textTransform: 'uppercase' }} numberOfLines={1}>{name}</Text>
            <Text style={{ fontFamily: font.mono, fontSize: 11.5, color: soft }} numberOfLines={1}>@{username}</Text>
            {look.title ? (
              <View style={{ alignSelf: 'flex-start', marginTop: 4, borderWidth: 1, borderColor: c.gold, backgroundColor: 'rgba(11,11,14,0.55)', paddingHorizontal: 6, paddingVertical: 1, transform: [{ skewX: '-12deg' }] }}>
                <Text style={{ fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1, color: c.gold }}>★ {look.title.name.toUpperCase()}</Text>
              </View>
            ) : null}
            {look.tagline ? <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: ink, marginTop: 4, fontStyle: 'italic' }} numberOfLines={2}>“{look.tagline}”</Text> : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(2) }}>
          <View style={{ flexDirection: 'row', gap: 6, flexShrink: 1 }}>
            {badges.map((bd) => (
              <View key={bd.key} accessibilityLabel={`${bd.name}, ${bd.tier}`} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(11,11,14,0.55)', borderWidth: 1.5, borderColor: bd.color, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={bd.icon as never} size={14} color={bd.color} />
              </View>
            ))}
          </View>
          {favDriverName ? (
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 0.6, color: soft, textTransform: 'uppercase', flexShrink: 1 }} numberOfLines={1}>Backs {favDriverName}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
