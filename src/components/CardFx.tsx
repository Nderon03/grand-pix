/**
 * The driver card's extras: background patterns, animated effects, the car and the race-number
 * roundel. SVG for drawing, Animated for movement (so it runs on phones and the web alike).
 * Effects sit still when the phone asks for reduced motion.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern as SvgPattern, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Look } from '@/lib/cosmetics';
import { EVENT_TIER_COLOR } from '@/lib/events';

const native = Platform.OS !== 'web';
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
/** the same "random" numbers every render, so nothing jumps */
const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub?.remove?.();
  }, []);
  return reduced;
}

// ── Patterns ────────────────────────────────────────────────────────────────────────────────
export function CardPattern({ look, width, height }: { look: Look; width: number; height: number }) {
  const id = useSvgId();
  const acc = look.livery.accent;
  const b = look.livery.colors[1];
  const k = look.pattern.key;
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Defs>
        <SvgPattern id={`carbon${id}`} width={8} height={8} patternUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={4} height={4} fill="#000" opacity={0.28} />
          <Rect x={4} y={4} width={4} height={4} fill="#000" opacity={0.28} />
          <Rect x={4} y={0} width={4} height={4} fill="#fff" opacity={0.05} />
        </SvgPattern>
        <SvgPattern id={`hex${id}`} width={24} height={41.6} patternUnits="userSpaceOnUse">
          <Path d="M12 0 L24 6.9 L24 20.8 L12 27.7 L0 20.8 L0 6.9 Z M12 27.7 L12 41.6" stroke={acc} strokeWidth={1} fill="none" opacity={0.18} />
        </SvgPattern>
        <SvgPattern id={`kerb${id}`} width={28} height={14} patternUnits="userSpaceOnUse">
          <Polygon points="0,14 14,14 18,0 4,0" fill="#E8412C" />
          <Polygon points="14,14 28,14 32,0 18,0" fill="#F2F2F5" />
        </SvgPattern>
        <SvgPattern id={`flag${id}`} width={20} height={20} patternUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={10} height={10} fill="#F2F2F5" />
          <Rect x={10} y={10} width={10} height={10} fill="#F2F2F5" />
          <Rect x={10} y={0} width={10} height={10} fill="#0B0B0E" />
          <Rect x={0} y={10} width={10} height={10} fill="#0B0B0E" />
        </SvgPattern>
        <LinearGradient id={`fade${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={acc} stopOpacity={0} />
          <Stop offset="1" stopColor={acc} stopOpacity={0.5} />
        </LinearGradient>
      </Defs>

      {k === 'stripes' ? (
        <>
          <Polygon points={`${width * 0.58},0 ${width * 0.66},0 ${width * 0.36},${height} ${width * 0.28},${height}`} fill={acc} opacity={0.14} />
          <Polygon points={`${width * 0.7},0 ${width * 0.73},0 ${width * 0.43},${height} ${width * 0.4},${height}`} fill={acc} opacity={0.1} />
        </>
      ) : null}

      {k === 'carbon' ? <Rect x={0} y={0} width={width} height={height} fill={`url(#carbon${id})`} /> : null}

      {k === 'speed'
        ? Array.from({ length: 14 }, (_, i) => {
            const y = (i + 0.5) * (height / 14);
            const len = width * (0.25 + rand(i) * 0.45);
            return <Rect key={i} x={width - len} y={y} width={len} height={1 + rand(i, 2) * 2.5} fill={`url(#fade${id})`} opacity={0.5 + rand(i, 3) * 0.5} />;
          })
        : null}

      {k === 'kerb' ? (
        <>
          <Rect x={0} y={height - 16} width={width} height={14} fill={`url(#kerb${id})`} opacity={0.9} />
          <Rect x={0} y={height - 18} width={width} height={2} fill="#F2F2F5" opacity={0.6} />
          <Rect x={0} y={0} width={width} height={6} fill={`url(#kerb${id})`} opacity={0.5} />
        </>
      ) : null}

      {k === 'hex' ? <Rect x={0} y={0} width={width} height={height} fill={`url(#hex${id})`} /> : null}

      {k === 'circuit' ? (
        // a made-up track: long straight, hairpin, esses, back to the line
        <G opacity={0.32} transform={`translate(${width * 0.42}, ${height * 0.08}) scale(${(width * 0.56) / 200}, ${(height * 0.84) / 130})`}>
          <Path
            d="M20 110 L150 110 C180 110 190 90 175 75 L140 55 C125 47 130 30 150 28 L175 26 C195 24 195 5 175 5 L60 5 C40 5 30 18 40 32 C50 46 40 60 22 64 C5 68 0 90 8 102 C12 108 15 110 20 110 Z"
            stroke={acc} strokeWidth={5} fill="none" strokeLinejoin="round"
          />
          <Rect x={80} y={104} width={4} height={12} fill="#F2F2F5" />
          <Circle cx={150} cy={110} r={4} fill={acc} />
        </G>
      ) : null}

      {k === 'grid'
        ? Array.from({ length: 8 }, (_, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const x = width * (0.52 + col * 0.22);
            const y = height * 0.1 + row * (height * 0.22) + col * height * 0.1;
            return <Path key={i} d={`M${x} ${y} L${x + width * 0.14} ${y} M${x} ${y} L${x} ${y + height * 0.08} M${x + width * 0.14} ${y} L${x + width * 0.14} ${y + height * 0.08}`} stroke="#F2F2F5" strokeWidth={2.5} opacity={0.22} />;
          })
        : null}

      {k === 'flag' ? (
        <>
          <Defs>
            <ClipPath id={`wave${id}`}>
              <Path d={`M${width * 0.5} 0 C${width * 0.62} ${height * 0.25} ${width * 0.48} ${height * 0.6} ${width * 0.6} ${height} L${width} ${height} L${width} 0 Z`} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#wave${id})`} opacity={0.2}>
            <Rect x={0} y={0} width={width} height={height} fill={`url(#flag${id})`} />
          </G>
        </>
      ) : null}

      {k === 'crown' ? <CrownJewel width={width} height={height} tier={look.eventTier} /> : null}

      {/* a soft vignette so text always reads */}
      <Rect x={0} y={height * 0.55} width={width} height={height * 0.45} fill={b} opacity={0.18} />
    </Svg>
  );
}

/** The Crown Jewel pattern: stadium lights and a laurel wreath with a crown, in your tier's colour. */
function CrownJewel({ width, height, tier }: { width: number; height: number; tier: number }) {
  const col = EVENT_TIER_COLOR[Math.max(1, tier)];
  const cx = width * 0.76;
  const cy = height * 0.52;
  const r = height * 0.36;
  const leaves = Array.from({ length: 9 }, (_, i) => i);
  return (
    <G>
      {/* stadium lights: more of them, brighter, the better you finished */}
      {Array.from({ length: 1 + Math.max(1, tier) }, (_, i) => {
        const x = width * (0.08 + i * 0.22);
        return <Polygon key={i} points={`${x - 4},0 ${x + 4},0 ${x + width * 0.16},${height} ${x - width * 0.16},${height}`} fill={col} opacity={0.05 + tier * 0.02} />;
      })}
      <G opacity={0.35 + tier * 0.08}>
        {[-1, 1].map((side) =>
          leaves.map((i) => {
            // two branches curving up from the bottom of the wreath, leaves along the curve
            const deg = 100 + (i / (leaves.length - 1)) * 130; // 100° (bottom) → 230° (upper left)
            const th = (deg * Math.PI) / 180;
            const x = cx + side * -1 * Math.cos(th) * r * (side > 0 ? -1 : 1) * -1;
            const y = cy + Math.sin(th) * r;
            const rot = side < 0 ? deg + 90 + 25 : 180 - deg + 90 - 25;
            return <Ellipse key={`${side}${i}`} cx={side < 0 ? cx + Math.cos(th) * r : cx - Math.cos(th) * r} cy={y} rx={r * 0.07} ry={r * 0.17} fill={col} transform={`rotate(${rot} ${side < 0 ? cx + Math.cos(th) * r : cx - Math.cos(th) * r} ${y})`} />;
          }),
        )}
        <Polygon points={`${cx - r * 0.45},${cy - r * 0.05} ${cx - r * 0.5},${cy - r * 0.55} ${cx - r * 0.22},${cy - r * 0.3} ${cx},${cy - r * 0.68} ${cx + r * 0.22},${cy - r * 0.3} ${cx + r * 0.5},${cy - r * 0.55} ${cx + r * 0.45},${cy - r * 0.05}`} fill={col} />
        {tier >= 4 ? [0, 1, 2].map((i) => <Circle key={i} cx={cx + (i - 1) * r * 0.3} cy={cy - r * 0.4 + (i === 1 ? -r * 0.1 : 0)} r={r * 0.06} fill="#FFFFFF" />) : null}
      </G>
    </G>
  );
}

// ── Effects ─────────────────────────────────────────────────────────────────────────────────
function useLoop(duration: number, delay = 0, reduced = false) {
  const v = useRef(new Animated.Value(reduced ? 0.5 : 0)).current;
  useEffect(() => {
    if (reduced) { v.setValue(0.5); return; }
    const anim = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: native }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: native }),
    ]));
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay, reduced]);
  return v;
}

export function Shimmer({ width, height, reduced }: { width: number; height: number; reduced: boolean }) {
  const t = useLoop(1800, 2200, reduced);
  const id = useSvgId();
  const band = width * 0.35;
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [-band * 1.5, width + band] });
  if (reduced) return null;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -height * 0.3, left: 0, width: band, height: height * 1.6, transform: [{ translateX: x }, { rotate: '18deg' }] }}>
      <Svg width={band} height={height * 1.6}>
        <Defs>
          <LinearGradient id={`sh${id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#fff" stopOpacity={0.22} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={band} height={height * 1.6} fill={`url(#sh${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Streak({ i, width, height, color, reduced }: { i: number; width: number; height: number; color: string; reduced: boolean }) {
  const t = useLoop(700 + rand(i) * 700, rand(i, 4) * 1200, reduced);
  const len = 40 + rand(i, 2) * 90;
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [width + 20, -len - 20] });
  return <Animated.View style={{ position: 'absolute', top: height * (0.08 + rand(i, 3) * 0.84), left: 0, width: len, height: 1.5 + rand(i, 5) * 1.5, borderRadius: 2, backgroundColor: color, opacity: 0.35 + rand(i, 6) * 0.35, transform: [{ translateX: x }] }} />;
}

function Drop({ i, width, height, reduced }: { i: number; width: number; height: number; reduced: boolean }) {
  const t = useLoop(500 + rand(i) * 400, rand(i, 7) * 900, reduced);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [-20, height + 20] });
  return <Animated.View style={{ position: 'absolute', left: rand(i, 8) * width, top: 0, width: 1.5, height: 12 + rand(i, 9) * 8, backgroundColor: '#BFD9FF', opacity: 0.45, transform: [{ translateY: y }, { rotate: '12deg' }] }} />;
}

function Glow({ width, height, reduced }: { width: number; height: number; reduced: boolean }) {
  const id = useSvgId();
  const t = useLoop(2400, 0, reduced);
  const opacity = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 0.7, 0.25] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, opacity }}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id={`gl${id}`} cx="30%" cy="55%" r="60%">
            <Stop offset="0" stopColor="#B07CFF" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#B07CFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#gl${id})`} />
        <Rect x={2} y={2} width={width - 4} height={height - 4} rx={18} stroke="#B07CFF" strokeWidth={2} fill="none" opacity={0.6} />
      </Svg>
    </Animated.View>
  );
}

function Spark({ i, width, height, reduced }: { i: number; width: number; height: number; reduced: boolean }) {
  const t = useLoop(600 + rand(i) * 500, rand(i, 10) * 1500, reduced);
  const sx = width * (0.05 + rand(i, 11) * 0.3);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [sx, sx + width * (0.25 + rand(i, 12) * 0.3)] });
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [height - 6, height * (0.45 + rand(i, 13) * 0.3)] });
  const opacity = t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.8, 0] });
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 4, height: 4, borderRadius: 2, backgroundColor: rand(i, 14) > 0.5 ? '#FFD27A' : '#FF8A3D', opacity, transform: [{ translateX: x }, { translateY: y }] }} />;
}

const FIREWORK = ['#F5C451', '#FF6B61', '#7FE7FF', '#B07CFF', '#3DDC84'];
/** a firework: a ring of dots bursting out and fading */
function Burst({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useLoop(1400, i * 700 + rand(i, 81) * 600);
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 0.8, 0] });
  const size = height * (0.45 + rand(i, 82) * 0.25);
  const col = FIREWORK[i % FIREWORK.length];
  return (
    <Animated.View style={{ position: 'absolute', left: width * (0.15 + rand(i, 83) * 0.7) - size / 2, top: height * (0.1 + rand(i, 84) * 0.35) - size / 2, width: size, height: size, opacity, transform: [{ scale }] }}>
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2;
        return <View key={k} style={{ position: 'absolute', left: size / 2 + Math.cos(a) * size * 0.45 - 2, top: size / 2 + Math.sin(a) * size * 0.45 - 2, width: 4, height: 4, borderRadius: 2, backgroundColor: col }} />;
      })}
    </Animated.View>
  );
}

/** champagne: a spray of golden drops arcing up from the podium */
function Bubble({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useLoop(900 + rand(i) * 500, rand(i, 91) * 1200);
  const sx = width * 0.12;
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [sx, sx + width * (0.35 + rand(i, 92) * 0.5)] });
  const y = t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [height * 0.8, height * (0.05 + rand(i, 93) * 0.25), height * 0.75] });
  const opacity = t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.95, 0.8, 0] });
  const s = 2.5 + rand(i, 94) * 3;
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s / 2, backgroundColor: rand(i, 95) > 0.4 ? '#F5E3A1' : '#FFFFFF', opacity, transform: [{ translateX: x }, { translateY: y }] }} />;
}

export function CardEffect({ look, width, height }: { look: Look; width: number; height: number }) {
  const reduced = useReducedMotion();
  const k = look.effect.key;
  const items = useMemo(() => Array.from({ length: k === 'rain' ? 22 : k === 'sparks' ? 14 : k === 'champagne' ? 26 : k === 'fireworks' ? 3 : 8 }, (_, i) => i), [k]);
  if (k === 'none') return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      {k === 'shimmer' ? <Shimmer width={width} height={height} reduced={reduced} /> : null}
      {k === 'glow' ? <Glow width={width} height={height} reduced={reduced} /> : null}
      {k === 'streaks' && !reduced ? items.map((i) => <Streak key={i} i={i} width={width} height={height} color={look.livery.accent} reduced={reduced} />) : null}
      {k === 'rain' && !reduced ? items.map((i) => <Drop key={i} i={i} width={width} height={height} reduced={reduced} />) : null}
      {k === 'sparks' && !reduced ? items.map((i) => <Spark key={i} i={i} width={width} height={height} reduced={reduced} />) : null}
      {k === 'fireworks' && !reduced ? items.map((i) => <Burst key={i} i={i} width={width} height={height} />) : null}
      {k === 'champagne' && !reduced ? items.map((i) => <Bubble key={i} i={i} width={width} height={height} />) : null}
    </View>
  );
}

// ── Art: the car and the roundel ────────────────────────────────────────────────────────────
/** A side-on F1 car in your livery, with your helmet in the cockpit and your number on the side. */
export function Car({ look, width }: { look: Look; width: number }) {
  const id = useSvgId();
  const [a, b] = look.livery.colors;
  const acc = look.livery.accent;
  const height = width * 0.32;
  return (
    <Svg width={width} height={height} viewBox="0 0 250 80" accessibilityLabel="Car in your livery">
      <Defs>
        <LinearGradient id={`car${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
      </Defs>
      {/* shadow on the track */}
      <Path d="M20 74 C60 70 200 70 240 74 C200 78 60 78 20 74 Z" fill="#000" opacity={0.35} />
      {/* rear wing */}
      <Rect x={8} y={14} width={8} height={34} rx={2} fill={b} />
      <Rect x={4} y={12} width={30} height={9} rx={2} fill={`url(#car${id})`} />
      <Rect x={4} y={12} width={30} height={2.5} fill={acc} />
      {/* body: engine cover → sidepod → nose */}
      <Path d="M22 52 L30 36 C40 26 70 22 92 24 L108 18 C114 16 122 16 126 22 L136 36 L196 40 C214 41 232 46 244 52 L244 56 L22 58 Z" fill={`url(#car${id})`} />
      <Path d="M60 44 L200 46 L232 52" stroke={acc} strokeWidth={3} fill="none" />
      {/* airbox, sidepod intake, floor */}
      <Path d="M92 24 L100 12 L110 12 L108 18 Z" fill={b} />
      <Path d="M134 37 L150 38 L148 46 L132 45 Z" fill="#0B0B0E" opacity={0.7} />
      <Rect x={40} y={56} width={170} height={3} fill="#0B0B0E" opacity={0.8} />
      {/* halo + helmet */}
      <Circle cx={117} cy={26} r={7} fill={acc} />
      <Rect x={112} y={26} width={10} height={3} fill="#0B0B0E" opacity={0.85} />
      <Path d="M100 24 C108 12 126 12 134 22" stroke="#15161B" strokeWidth={3.5} fill="none" />
      {/* front wing */}
      <Path d="M206 58 L246 58 L246 63 L200 63 Z" fill={b} />
      <Rect x={232} y={50} width={3} height={10} fill={acc} />
      {/* number */}
      {look.number ? <SvgText x={150} y={51} fontSize={14} fontWeight="bold" fill={acc === '#14151B' ? '#fff' : acc} textAnchor="middle" fontStyle="italic">{look.number}</SvgText> : null}
      {/* wheels */}
      {[52, 196].map((cx) => (
        <G key={cx}>
          <Circle cx={cx} cy={58} r={16} fill="#0B0B0E" />
          <Circle cx={cx} cy={58} r={9} fill="#2A2B33" stroke={acc} strokeWidth={1.5} />
          <Circle cx={cx} cy={58} r={2.5} fill={acc} />
        </G>
      ))}
    </Svg>
  );
}

/** A big race-number roundel (initials if you haven't picked a number). */
export function Roundel({ look, label, size }: { look: Look; label: string; size: number }) {
  const [a, b] = look.livery.colors;
  const acc = look.livery.accent;
  const text = look.number ? String(look.number) : label;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={look.number ? `Race number ${look.number}` : `${label} roundel`}>
      <Circle cx={50} cy={50} r={48} fill="#F2F2F5" />
      <Circle cx={50} cy={50} r={41} fill={a} />
      <Circle cx={50} cy={50} r={41} fill={b} opacity={0.35} />
      <Circle cx={50} cy={50} r={44.5} stroke={acc} strokeWidth={3} fill="none" />
      <SvgText x={50} y={text.length > 2 ? 60 : 64} fontSize={text.length > 2 ? 30 : 42} fontWeight="bold" fontStyle="italic" fill={acc === '#14151B' ? '#F2F2F5' : acc} textAnchor="middle">{text}</SvgText>
    </Svg>
  );
}
