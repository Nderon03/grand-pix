/**
 * The art on a driver card, drawn to look solid: a side-on helmet (shell, visor, sponsor band,
 * highlights and shadow), an F1 car and a race-number roundel. Your DESIGN paints whichever one you
 * chose, in your livery's colours, so picking the car gives you a car with your stripes, flames…
 * SVG only, so it looks the same everywhere and stays sharp at any size.
 */
import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { materialFor, type Look } from '@/lib/cosmetics';
import { blip, loop, pulse, useClock } from './useClock';

const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
/** a readable colour on top of the accent */
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#0B0B0E' : '#FFFFFF';
};
/** a four-point glint, for sparkle on the best finishes */
const glint = (cx: number, cy: number, r: number) => `M${cx} ${cy - r} L${cx + r * 0.22} ${cy - r * 0.22} L${cx + r} ${cy} L${cx + r * 0.22} ${cy + r * 0.22} L${cx} ${cy + r} L${cx - r * 0.22} ${cy + r * 0.22} L${cx - r} ${cy} L${cx - r * 0.22} ${cy - r * 0.22} Z`;
/** a bright diagonal band that sweeps across whatever clip it sits in */
function Sheen({ t, period = 3800 }: { t: number; period?: number }) {
  const p = loop(t, period);
  if (p > 0.45) return null;
  const x = -60 + (p / 0.45) * 380;
  return (
    <G>
      <Polygon points={`${x},0 ${x + 30},0 ${x + 6},85 ${x - 24},85`} fill="#FFFFFF" opacity={0.38} />
      <Polygon points={`${x + 40},0 ${x + 46},0 ${x + 22},85 ${x + 16},85`} fill="#FFFFFF" opacity={0.22} />
    </G>
  );
}
/** four-point sparkles that pop one after another; the still pose shows them all */
function Sparkles({ t, at, period = 2400 }: { t: number | null; at: [number, number, number][]; period?: number }) {
  return (
    <G>
      {at.map(([x, y, r], i) => {
        const s = t === null ? 1 : blip(loop(t, period, -i * (period / at.length)), 0, 0.42);
        return s > 0.03 ? <Path key={i} d={glint(x, y, r * s)} fill="#FFFFFF" opacity={0.95} /> : null;
      })}
    </G>
  );
}
/** text that reads on anything: light fill, dark outline */
const OUTLINE = { stroke: '#000000', strokeOpacity: 0.75, strokeLinejoin: 'round' as const };
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');

/**
 * A design, painted inside a box (0,0)–(w,h). Shapes scale with the box; symbols (stars, crowns)
 * keep their proportions, so the same design works on a helmet, a car's bodywork and a roundel.
 */
export function DesignLayer({ design, w, h, a, b, acc }: { design: string; w: number; h: number; a: string; b: string; acc: string }) {
  const m = Math.min(w, h);
  switch (design) {
    case 'stripe':
      return <Path d={`M${-w * 0.05} ${h * 0.62} C${w * 0.3} ${h * 0.25} ${w * 0.6} ${h * 0.2} ${w * 1.05} ${h * 0.3}`} stroke={acc} strokeWidth={m * 0.11} fill="none" />;
    case 'split':
      return (
        <G>
          <Polygon points={`${w * 0.55},0 ${w},0 ${w},${h} ${w * 0.4},${h}`} fill={b} />
          <Polygon points={`${w * 0.52},0 ${w * 0.58},0 ${w * 0.43},${h} ${w * 0.37},${h}`} fill={acc} />
        </G>
      );
    case 'arrow':
      return <Polygon points={`0,${h * 0.28} ${w * 0.62},${h * 0.48} 0,${h * 0.68} 0,${h * 0.56} ${w * 0.42},${h * 0.48} 0,${h * 0.4}`} fill={acc} />;
    case 'flames':
      return (
        <G>
          {[0, 1, 2, 3].map((i) => {
            const y = h * (0.4 + i * 0.12);
            const len = w * (0.55 + (i % 2) * 0.15);
            return <Path key={i} d={`M0 ${y - h * 0.06} C${len * 0.4} ${y - h * 0.12} ${len * 0.7} ${y - h * 0.02} ${len} ${y - h * 0.1} C${len * 0.8} ${y + h * 0.02} ${len * 0.4} ${y + h * 0.08} 0 ${y + h * 0.05} Z`} fill={i % 2 ? '#FFD23F' : acc} opacity={0.95} />;
          })}
        </G>
      );
    case 'star':
      return (
        <G>
          <Polygon points={star(w * 0.36, h * 0.46, m * 0.17)} fill={acc} />
          <Polygon points={star(w * 0.62, h * 0.28, m * 0.06)} fill={acc} opacity={0.8} />
          <Polygon points={star(w * 0.18, h * 0.26, m * 0.05)} fill={acc} opacity={0.7} />
        </G>
      );
    case 'bolt':
      return <Polygon points={`${w * 0.08},${h * 0.3} ${w * 0.48},${h * 0.36} ${w * 0.4},${h * 0.48} ${w * 0.92},${h * 0.5} ${w * 0.3},${h * 0.72} ${w * 0.4},${h * 0.56} ${w * 0.02},${h * 0.52}`} fill={acc} />;
    case 'halo':
      return (
        <G>
          <Ellipse cx={w * 0.45} cy={h * 0.5} rx={w * 0.42} ry={h * 0.36} stroke={acc} strokeWidth={m * 0.06} fill="none" />
          <Ellipse cx={w * 0.45} cy={h * 0.5} rx={w * 0.42} ry={h * 0.36} stroke={acc} strokeWidth={m * 0.16} fill="none" opacity={0.18} />
        </G>
      );
    case 'tiger':
      return (
        <G>
          {Array.from({ length: 6 }, (_, i) => {
            const x = w * (0.08 + i * 0.15);
            return <Path key={i} d={`M${x} ${h * 0.08} C${x + w * 0.08} ${h * 0.3} ${x - w * 0.04} ${h * 0.5} ${x + w * 0.06} ${h * 0.75} L${x + w * 0.03} ${h * 0.76} C${x - w * 0.08} ${h * 0.5} ${x + w * 0.03} ${h * 0.3} ${x - w * 0.03} ${h * 0.08} Z`} fill={i % 2 ? '#0B0B0E' : acc} opacity={0.85} />;
          })}
        </G>
      );
    case 'crown':
      return <Polygon points={`${w * 0.2},${h * 0.44} ${w * 0.24},${h * 0.18} ${w * 0.33},${h * 0.32} ${w * 0.4},${h * 0.12} ${w * 0.47},${h * 0.32} ${w * 0.56},${h * 0.18} ${w * 0.6},${h * 0.44}`} fill={acc} />;
    case 'chequer': {
      const sq = m * 0.12;
      const cols = Math.ceil(w / sq);
      const rows = 3;
      return (
        <G>
          {Array.from({ length: cols * rows }, (_, k) => {
            const cx = k % cols;
            const cy = Math.floor(k / cols);
            return (cx + cy) % 2 ? <Rect key={k} x={cx * sq} y={h * 0.62 + cy * sq} width={sq} height={sq} fill={acc === '#E8412C' ? '#0B0B0E' : acc} /> : <Rect key={k} x={cx * sq} y={h * 0.62 + cy * sq} width={sq} height={sq} fill="#F2F2F5" />;
          })}
        </G>
      );
    }
    default:
      return null;
  }
}

// ── The helmet ──────────────────────────────────────────────────────────────────────────────
const SHELL = 'M13 67 C11 38 31 13 57 13 C80 13 95 30 96 52 C97 65 93 77 84 83 C77 87 69 88 59 88 L37 88 C23 88 14 80 13 67 Z';
const VISOR = 'M47 42 C59 35 84 35 95 44 C96.5 50 96.5 56 94.5 62 C81 65.5 60 65.5 49 61 C44 55 43 47 47 42 Z';
const BAND = 'M42 37 C57 28 84 28 94 37 L95 43 C84 34 59 34 47 42 Z';

/** A side-on helmet in your livery and design. `backdrop` puts it on a round dark plate (for avatars). */
export function Helmet({ name, look, size = 56, backdrop = true }: { name: string; look: Pick<Look, 'livery' | 'helmet'> & { level?: number }; size?: number; backdrop?: boolean }) {
  const id = useSvgId();
  const [a, b] = look.livery.colors;
  const acc = look.livery.accent;
  const mat = materialFor(look.level ?? 1);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`${name}'s helmet, ${mat.name} finish`}>
      <Defs>
        <RadialGradient id={`bd${id}`} cx="50%" cy="40%" r="65%"><Stop offset="0" stopColor="#2B2D38" /><Stop offset="1" stopColor="#0B0B0E" /></RadialGradient>
        <LinearGradient id={`sh${id}`} x1="0.1" y1="0" x2="0.6" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
        <RadialGradient id={`hl${id}`} cx="38%" cy="28%" r="45%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient>
        <LinearGradient id={`dk${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.45" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.55} /></LinearGradient>
        <LinearGradient id={`vs${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={mat.visor[0]} /><Stop offset="0.55" stopColor={mat.visor[1]} /><Stop offset="1" stopColor={mat.visor[2]} /></LinearGradient>
        <LinearGradient id={`mt${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={mat.metal[0]} /><Stop offset="0.5" stopColor={mat.metal[1]} /><Stop offset="1" stopColor={mat.metal[2]} /></LinearGradient>
        <ClipPath id={`cl${id}`}><Path d={SHELL} /></ClipPath>
      </Defs>
      {backdrop ? <Circle cx={50} cy={50} r={50} fill={`url(#bd${id})`} /> : null}
      {/* collar and shadow under the helmet */}
      <Ellipse cx={52} cy={90} rx={30} ry={4} fill="#000" opacity={0.45} />
      <Path d="M32 82 L70 82 L67 90 L35 90 Z" fill="#15161B" />
      {/* shell, design, shading */}
      <G clipPath={`url(#cl${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#sh${id})`} />
        <G transform="translate(12 14)"><DesignLayer design={look.helmet.key} w={80} h={72} a={a} b={b} acc={acc} /></G>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#dk${id})`} />
        <Rect x={0} y={0} width={100} height={100} fill={`url(#hl${id})`} />
      </G>
      <Path d={SHELL} stroke="#000" strokeOpacity={0.35} strokeWidth={1.2} fill="none" />
      {/* the rim trim, in your level's metal */}
      <Path d="M15 72 C17 81 26 87 38 87 L59 87 C70 87 79 85 85 80" stroke={`url(#mt${id})`} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      {/* sponsor band, visor, reflection */}
      <Path d={BAND} fill={acc} />
      <Path d={VISOR} fill={`url(#vs${id})`} stroke={`url(#mt${id})`} strokeWidth={1.4} />
      <Path d="M53 45 C64 41 80 41 91 46" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M56 50 C64 48 72 48 78 49" stroke="#9FD4FF" strokeOpacity={0.25} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      {/* rear spoiler, top vent, chin vent, and your initials on the back */}
      <Path d="M22 26 L40 17 L38 25 Z" fill="#0F1015" opacity={0.9} />
      <Rect x={46} y={16} width={11} height={3} rx={1.5} fill="#000" opacity={0.4} />
      {[0, 1, 2].map((i) => <Rect key={i} x={72 + i * 5} y={74} width={3} height={7} rx={1.2} fill="#000" opacity={0.45} />)}
      <SvgText fontFamily="Helvetica, Arial, sans-serif" x={30} y={64} fontSize={10.5} fontWeight="bold" fill="#FFFFFF" {...OUTLINE} strokeWidth={2.2} textAnchor="middle">{initials(name)}</SvgText>
      <SvgText fontFamily="Helvetica, Arial, sans-serif" x={30} y={64} fontSize={10.5} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">{initials(name)}</SvgText>
      {/* gems on the sponsor band, sparkle on the shell */}
      {Array.from({ length: mat.gems }, (_, i) => <Circle key={i} cx={58 + i * 6} cy={35.6 - Math.sin((i / 6) * Math.PI) * 1.5} r={1.5} fill={mat.key === 'diamond' ? '#FFFFFF' : ['#FF5F7A', '#5FD4FF', '#7DFF9E'][i % 3]} stroke="#000" strokeOpacity={0.3} strokeWidth={0.4} />)}
      {mat.sparkle ? [[30, 30, 4.5], [22, 50, 3], [40, 22, 2.5]].map(([x, y, r]) => <Path key={`${x}${y}`} d={glint(x, y, r)} fill="#FFFFFF" opacity={0.9} />) : null}
    </Svg>
  );
}

// ── The car ─────────────────────────────────────────────────────────────────────────────────
const BODY = 'M22 52 L30 36 C40 26 70 22 92 24 L108 18 C114 16 122 16 126 22 L136 36 L196 40 C214 41 232 46 244 52 L244 56 L22 58 Z';

/**
 * A side-on F1 car: bodywork in your livery with your design, your helmet in the cockpit and your
 * number. The better you get, the faster it looks: from level 5 the wheels spin and the air
 * streams past, from 7 the plank throws sparks and the exhaust glows, from 9 light runs down the
 * bodywork, and at 10 the wingtips trail light and the rain light blinks.
 */
export function Car({ look, width, t: fixed }: { look: Look; width: number; t?: number | null }) {
  const id = useSvgId();
  const live = useClock(fixed === undefined && width >= 90);
  const t = fixed === undefined ? live : fixed;
  const lvl = look.level ?? 1;
  const go = (n: number) => lvl >= n;
  const spin = t === null ? 0 : (t * 0.75) % 360;
  const bob = t === null ? 0 : Math.sin(t / 95) * 0.45;
  const [a, b] = look.livery.colors;
  const acc = look.livery.accent;
  const mat = materialFor(look.level ?? 1);
  return (
    <Svg width={width} height={width * 0.34} viewBox="0 0 250 85" accessibilityLabel="Car in your livery">
      <Defs>
        <LinearGradient id={`bd${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
        <LinearGradient id={`gl${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.4} /><Stop offset="0.35" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.45} /></LinearGradient>
        <RadialGradient id={`ty${id}`} cx="45%" cy="40%" r="60%"><Stop offset="0" stopColor="#3A3B44" /><Stop offset="1" stopColor="#060608" /></RadialGradient>
        <ClipPath id={`cb${id}`}><Path d={BODY} /></ClipPath>
        <LinearGradient id={`tr${id}`} x1="1" y1="0" x2="0" y2="0"><Stop offset="0" stopColor={inkOn(b) === '#FFFFFF' ? '#7FE7FF' : acc} stopOpacity={0.95} /><Stop offset="1" stopColor={inkOn(b) === '#FFFFFF' ? '#7FE7FF' : acc} stopOpacity={0} /></LinearGradient>
        <LinearGradient id={`mt${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={mat.metal[0]} /><Stop offset="0.5" stopColor={mat.metal[1]} /><Stop offset="1" stopColor={mat.metal[2]} /></LinearGradient>
      </Defs>
      <Ellipse cx={136} cy={78} rx={110} ry={4.5} fill="#000" opacity={0.45} />
      {/* air streaming past, behind the car */}
      {go(5) ? Array.from({ length: 6 }, (_, i) => {
        const p = t === null ? (i * 0.37) % 1 : loop(t, 520 + i * 60, i * 137);
        const y = [12, 24, 33, 46, 57, 68][i];
        const x = 34 - p * 70;
        return <Rect key={i} x={x} y={y} width={30 - (i % 3) * 7} height={1.3} rx={0.65} fill="#FFFFFF" opacity={(1 - p) * 0.6} />;
      }) : null}
      {/* light trailing off the rear wingtips */}
      {go(10) ? [0, 1].map((k) => {
        const w = t === null ? 0 : Math.sin(t / 120 + k * 2) * 1.2;
        return <Path key={k} d={`M27 ${14 + k * 6} C19 ${14 + k * 6 + w} 11 ${14 + k * 6 - w} 0 ${14 + k * 6 + w * 0.5}`} stroke={`url(#tr${id})`} strokeWidth={1.4 - k * 0.4} strokeLinecap="round" fill="none" />;
      }) : null}
      <G transform={`translate(24 ${3 + bob}) scale(0.9)`}>
      {/* rear wing */}
      <Rect x={9} y={14} width={7} height={36} rx={2} fill={b} />
      <Rect x={4} y={11} width={32} height={9} rx={2} fill={`url(#bd${id})`} />
      <Rect x={4} y={11} width={32} height={2.5} fill={acc} />
      {/* bodywork with your design */}
      <G clipPath={`url(#cb${id})`}>
        <Rect x={0} y={0} width={250} height={85} fill={`url(#bd${id})`} />
        <G transform="translate(30 16)"><DesignLayer design={look.helmet.key} w={210} h={42} a={a} b={b} acc={acc} /></G>
        <Rect x={0} y={0} width={250} height={85} fill={`url(#gl${id})`} />
      </G>
      <Path d={BODY} stroke="#000" strokeOpacity={0.4} strokeWidth={1} fill="none" />
      {/* airbox, sidepod intake, floor */}
      <Path d="M92 24 L100 12 L110 12 L108 18 Z" fill={b} />
      <Path d="M134 37 L150 38 L148 46 L132 45 Z" fill="#0B0B0E" opacity={0.75} />
      <Rect x={38} y={56} width={176} height={3.5} fill="#0B0B0E" />
      {/* the driver: a small helmet in your colours, under the halo */}
      <Circle cx={117} cy={25} r={7.5} fill={`url(#bd${id})`} stroke="#000" strokeOpacity={0.4} />
      <Path d="M114 24 C118 22 122 22 124.5 24 L124.5 27 C121 28 117 28 114 27 Z" fill="#0B0D12" />
      <Path d="M100 24 C108 11 126 11 134 22" stroke={mat.key === 'brass' || mat.key === 'bronze' ? '#1A1B21' : `url(#mt${id})`} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      {mat.sparkle ? <Sparkles t={t} at={[[70, 34, 4], [180, 44, 3.5], [124, 12, 3]]} /> : null}
      {/* front wing and nose */}
      <Path d="M206 58 L247 58 L247 63 L200 63 Z" fill={b} />
      <Rect x={232} y={49} width={3} height={11} fill={acc} />
      {/* exhaust glow and rain light at the back */}
      {go(7) ? <Ellipse cx={18.5} cy={45} rx={3.5} ry={2.4} fill="#FF8A3D" opacity={t === null ? 0.6 : 0.35 + 0.45 * pulse(loop(t, 260))} /> : null}
      {go(10) ? <Rect x={17} y={41} width={4} height={6} rx={1} fill="#FF2D2D" opacity={t === null || loop(t, 900) < 0.5 ? 1 : 0.25} /> : null}
      {go(9) ? <G clipPath={`url(#cb${id})`}>{t === null ? null : <Sheen t={t} />}</G> : null}
      {look.number ? (
        <G>
          <SvgText fontFamily="Helvetica, Arial, sans-serif" x={160} y={52} fontSize={14} fontWeight="bold" fontStyle="italic" fill="#FFFFFF" {...OUTLINE} strokeWidth={2.4} textAnchor="middle">{look.number}</SvgText>
          <SvgText fontFamily="Helvetica, Arial, sans-serif" x={160} y={52} fontSize={14} fontWeight="bold" fontStyle="italic" fill="#FFFFFF" textAnchor="middle">{look.number}</SvgText>
        </G>
      ) : null}
      {/* wheels */}
      {[52, 196].map((cx) => (
        <G key={cx}>
          <Circle cx={cx} cy={60} r={17} fill={`url(#ty${id})`} />
          <Circle cx={cx} cy={60} r={10} fill="#2A2B33" stroke={`url(#mt${id})`} strokeWidth={2.6} />
          <G transform={`rotate(${spin} ${cx} 60)`}>
            {Array.from({ length: 5 }, (_, k) => { const ang = (k / 5) * Math.PI * 2; return <Path key={k} d={`M${cx + Math.cos(ang) * 3.5} ${60 + Math.sin(ang) * 3.5} L${cx + Math.cos(ang) * 8.5} ${60 + Math.sin(ang) * 8.5}`} stroke={`url(#mt${id})`} strokeWidth={1.6} strokeLinecap="round" />; })}
            <Path d={`M${cx - 14.5} 60 A14.5 14.5 0 0 1 ${cx - 4} ${46}`} stroke={acc} strokeOpacity={0.55} strokeWidth={1.4} fill="none" />
            <Path d={`M${cx + 14.5} 60 A14.5 14.5 0 0 1 ${cx + 4} ${74}`} stroke={acc} strokeOpacity={0.55} strokeWidth={1.4} fill="none" />
          </G>
          <Circle cx={cx} cy={60} r={3.2} fill={`url(#mt${id})`} />
          <Path d={`M${cx - 12} ${52} A14 14 0 0 1 ${cx + 6} ${46}`} stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={2} fill="none" />
        </G>
      ))}
      {/* sparks off the plank */}
      {go(7) && t !== null ? Array.from({ length: 8 }, (_, k) => {
        const p = loop(t, 620, k * 77);
        const x = 36 - p * 40, y = 64 + p * 9 + (k % 3) * 1.5;
        return <Path key={k} d={`M${x} ${y} L${x + 5 - p * 2} ${y - 1}`} stroke={k % 2 ? '#FFE08A' : '#FFB347'} strokeWidth={1.1} strokeLinecap="round" opacity={1 - p} />;
      }) : null}
      </G>
    </Svg>
  );
}

// ── The roundel ─────────────────────────────────────────────────────────────────────────────
/** A race-number roundel (initials if no number): a raised disc with your design behind the number. */
export function Roundel({ look, label, size }: { look: Look; label: string; size: number }) {
  const id = useSvgId();
  const [a, b] = look.livery.colors;
  const acc = look.livery.accent;
  const text = look.number ? String(look.number) : label;
  const mat = materialFor(look.level ?? 1);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={look.number ? `Race number ${look.number}` : `${label} roundel`}>
      <Defs>
        <LinearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={mat.metal[0]} /><Stop offset="0.5" stopColor={mat.metal[1]} /><Stop offset="1" stopColor={mat.metal[2]} /></LinearGradient>
        <LinearGradient id={`face${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
        <RadialGradient id={`hl${id}`} cx="35%" cy="28%" r="55%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.45} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient>
        <ClipPath id={`cf${id}`}><Circle cx={50} cy={50} r={40} /></ClipPath>
      </Defs>
      <Circle cx={51} cy={53} r={48} fill="#000" opacity={0.4} />
      <Circle cx={50} cy={50} r={48} fill={`url(#rim${id})`} />
      <G clipPath={`url(#cf${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#face${id})`} />
        <G transform="translate(10 10)" opacity={0.55}><DesignLayer design={look.helmet.key} w={80} h={80} a={a} b={b} acc={acc} /></G>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#hl${id})`} />
      </G>
      <Circle cx={50} cy={50} r={40} stroke="#000" strokeOpacity={0.35} strokeWidth={1.5} fill="none" />
      <Circle cx={50} cy={50} r={44} stroke={acc} strokeWidth={2.5} fill="none" />
      {Array.from({ length: mat.gems * 2 }, (_, i) => {
        const ang = (i / (mat.gems * 2)) * Math.PI * 2 - Math.PI / 2;
        return <Circle key={i} cx={50 + Math.cos(ang) * 46} cy={50 + Math.sin(ang) * 46} r={1.8} fill={mat.key === 'diamond' ? '#FFFFFF' : ['#FF5F7A', '#5FD4FF', '#7DFF9E'][i % 3]} stroke="#000" strokeOpacity={0.3} strokeWidth={0.4} />;
      })}
      <SvgText fontFamily="Helvetica, Arial, sans-serif" x={50} y={text.length > 2 ? 60 : 64.5} fontSize={text.length > 2 ? 30 : 42} fontWeight="bold" fontStyle="italic" fill="#FFFFFF" {...OUTLINE} strokeWidth={4} textAnchor="middle">{text}</SvgText>
      <SvgText fontFamily="Helvetica, Arial, sans-serif" x={50} y={text.length > 2 ? 60 : 64.5} fontSize={text.length > 2 ? 30 : 42} fontWeight="bold" fontStyle="italic" fill="#FFFFFF" textAnchor="middle">{text}</SvgText>
      {mat.sparkle ? <Path d={glint(30, 26, 5)} fill="#FFFFFF" opacity={0.95} /> : null}
    </Svg>
  );
}
