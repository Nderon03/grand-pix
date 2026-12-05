/**
 * The OUTSIDE LINE moment: a side-on start/finish straight in front of a packed grandstand.
 * The rarer your answer, the bigger it gets:
 *   clean lap   → your car flashes across the line, a few camera flashes
 *   overtake    → you pass a rival on the line, the front rows stand up
 *   DRS pass    → the rear wing flap opens, sparks off the floor, a shockwave down the straight
 *   photo finish→ slow motion under the floodlights, whiteout, fan signs, most of the stand up
 *   round the outside → all of that, the chequered flag waves, confetti
 * A wrong answer: the car spins into the gravel in a puff of smoke and the crowd sits down.
 * Generic car, no liveries, no real circuit. Plain Views + Animated; respects Reduce motion.
 */
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View } from 'react-native';
import { c, font } from '@/theme/tokens';
import type { Tier } from './logic';

const H = 260;
const TRACK_TOP = 150;
const TRACK_H = 70;
const native = Platform.OS !== 'web';
const rand = (i: number, salt = 1) => { const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };
const SHIRTS = ['#3B3F52', '#5A2E33', '#2E4A5A', '#4A3B5A', '#5A4A2E', '#2E5A44', '#6B6F7C', '#7A2E2E', '#22324F'];
const RANK: Record<Tier, number> = { wrong: -1, clean: 0, overtake: 1, drs: 2, photo: 3, outside: 4 };

function Car({ color, drs, width = 112 }: { color: string; drs?: Animated.AnimatedInterpolation<string> | string; width?: number }) {
  const h = width * 0.3;
  return (
    <View style={{ width, height: h }}>
      {/* rear wing: endplate + the flap that opens for DRS */}
      <View style={{ position: 'absolute', left: 0, top: 0, width: 6, height: h * 0.6, backgroundColor: '#111' }} />
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 22, height: 4, backgroundColor: color, transform: [{ rotate: drs ?? '0deg' }] }} />
      <View style={{ position: 'absolute', left: 0, top: 6, width: 20, height: 4, backgroundColor: color }} />
      {/* body */}
      <View style={{ position: 'absolute', left: 10, right: 14, top: h * 0.35, height: h * 0.34, backgroundColor: color, borderTopRightRadius: h, borderTopLeftRadius: 6 }} />
      <View style={{ position: 'absolute', right: 0, top: h * 0.55, width: width * 0.32, height: h * 0.14, backgroundColor: color, borderTopRightRadius: h }} />
      {/* halo + driver */}
      <View style={{ position: 'absolute', left: width * 0.42, top: h * 0.18, width: width * 0.16, height: h * 0.24, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#111', borderTopLeftRadius: 10 }} />
      <View style={{ position: 'absolute', left: width * 0.46, top: h * 0.22, width: 9, height: 9, borderRadius: 5, backgroundColor: '#F5C451' }} />
      {/* front wing */}
      <View style={{ position: 'absolute', right: -2, top: h * 0.78, width: 18, height: 3, backgroundColor: '#111' }} />
      {/* wheels */}
      {[0.14, 0.76].map((x) => (
        <View key={x} style={{ position: 'absolute', left: width * x - 2, top: h * 0.48, width: h * 0.55, height: h * 0.55, borderRadius: h, backgroundColor: '#0B0B0E', borderWidth: 2, borderColor: '#2A2A33' }} />
      ))}
    </View>
  );
}

type Props = { tier: Tier; label: string; points?: number | null; onDone?: () => void };

export const CarSplash = memo(function CarSplash({ tier, label, points, onDone }: Props) {
  const [w, setW] = useState(360);
  const rank = RANK[tier];
  const slow = rank >= 3;
  const run = useRef(new Animated.Value(0)).current; // the car's run down the straight
  const rival = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const drs = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const crowd = useRef(new Animated.Value(0)).current;
  const fx = useRef(new Animated.Value(0)).current; // sparks, shockwave, confetti
  const stamp = useRef(new Animated.Value(0)).current;

  const fans = useMemo(() => Array.from({ length: 6 }, (_, row) => Array.from({ length: 26 }, (_, i) => ({ row, i, shirt: SHIRTS[Math.floor(rand(i, row + 1) * SHIRTS.length)], hop: 0.5 + rand(i, row + 7) }))).flat(), []);
  const cheering = tier === 'wrong' ? 0 : [1, 2, 4, 5, 6][rank];
  const signs = rank >= 3 ? ['SEND IT', 'P1!', 'WOW', 'OUTSIDE!'] : [];
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ x: rand(i, 3), y: rand(i, 5), color: [c.gold, '#fff', c.primary, c.push][i % 4] })), []);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      if (reduce) { run.setValue(tier === 'wrong' ? 0.5 : 1); stamp.setValue(1); onDone?.(); return; }
      const d = slow ? 2600 : 1300;
      const anims: Animated.CompositeAnimation[] = [];
      if (tier === 'wrong') {
        anims.push(Animated.parallel([
          Animated.timing(run, { toValue: 0.5, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        ]));
      } else {
        anims.push(Animated.parallel([
          Animated.timing(run, { toValue: 1, duration: d, easing: slow ? Easing.inOut(Easing.quad) : Easing.in(Easing.quad), useNativeDriver: native }),
          Animated.timing(rival, { toValue: 1, duration: d, easing: Easing.linear, useNativeDriver: native }),
          ...(rank >= 2 ? [Animated.timing(drs, { toValue: 1, duration: 200, delay: d * 0.25, useNativeDriver: native })] : []),
          Animated.timing(fx, { toValue: 1, duration: d * 1.3, delay: d * 0.4, useNativeDriver: native }),
          ...(rank >= 3 ? [Animated.sequence([Animated.delay(d * 0.72), Animated.timing(flash, { toValue: 1, duration: 120, useNativeDriver: native }), Animated.timing(flash, { toValue: 0, duration: 700, useNativeDriver: native })])] : []),
        ]));
      }
      Animated.sequence([
        ...anims,
        Animated.timing(stamp, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(2)), useNativeDriver: native }),
      ]).start(() => onDone?.());
      if (cheering) {
        Animated.loop(Animated.sequence([
          Animated.timing(crowd, { toValue: 1, duration: 220, useNativeDriver: native }),
          Animated.timing(crowd, { toValue: 0, duration: 260, useNativeDriver: native }),
        ]), { iterations: rank >= 3 ? 8 : 4 }).start();
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier]);

  const carX = run.interpolate({ inputRange: [0, 1], outputRange: [-130, w + 20] });
  const rivalX = rival.interpolate({ inputRange: [0, 1], outputRange: [-20, w * 0.82] });
  const finishX = w * 0.68;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, overflow: 'hidden', backgroundColor: '#090A0E', borderRadius: 7, borderWidth: 1, borderColor: c.border }}>
      {/* floodlights */}
      {[0.15, 0.5, 0.85].map((x) => <View key={x} style={{ position: 'absolute', left: w * x - 30, top: -40, width: 60, height: 90, borderRadius: 40, backgroundColor: 'rgba(255,255,230,0.05)' }} />)}
      {/* grandstand */}
      {fans.map((f) => {
        const up = f.row >= 6 - cheering;
        const y = 12 + f.row * 20;
        const size = 7 + f.row * 0.8;
        return (
          <Animated.View
            key={`${f.row}-${f.i}`}
            style={{
              position: 'absolute', left: (f.i / 26) * w + (f.row % 2) * 6, top: y, alignItems: 'center',
              opacity: 0.35 + f.row * 0.1,
              transform: [{ translateY: up ? crowd.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * f.hop] }) : tier === 'wrong' ? 4 : 0 }],
            }}
          >
            <View style={{ width: size * 0.8, height: size * 0.8, borderRadius: size, backgroundColor: '#C99A78' }} />
            <View style={{ width: size * 1.2, height: size, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: f.shirt }} />
          </Animated.View>
        );
      })}
      {signs.map((s, i) => (
        <Animated.View key={s} style={{ position: 'absolute', left: w * (0.12 + i * 0.22), top: 40 + (i % 2) * 34, backgroundColor: '#fff', paddingHorizontal: 5, paddingVertical: 2, transform: [{ rotate: `${(i % 2 ? 1 : -1) * 6}deg` }, { translateY: crowd.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }}>
          <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: c.bg }}>{s}</Text>
        </Animated.View>
      ))}
      {/* barrier + kerb + track + gravel */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: TRACK_TOP - 10, height: 6, backgroundColor: '#C7CBD3' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: TRACK_TOP - 4, height: 4, flexDirection: 'row' }}>
        {Array.from({ length: Math.ceil(w / 12) }, (_, i) => <View key={i} style={{ width: 12, backgroundColor: i % 2 ? '#fff' : c.primary }} />)}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: TRACK_TOP, height: TRACK_H, backgroundColor: '#2A2B31' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: TRACK_TOP + TRACK_H, bottom: 0, backgroundColor: '#8A7A5C' }} />
      {/* start/finish line */}
      <View style={{ position: 'absolute', left: finishX, top: TRACK_TOP, width: 12, height: TRACK_H, flexDirection: 'row', flexWrap: 'wrap' }}>
        {Array.from({ length: 24 }, (_, i) => <View key={i} style={{ width: 6, height: 6, backgroundColor: (Math.floor(i / 2) + i) % 2 ? '#fff' : '#111' }} />)}
      </View>
      {/* shockwave down the straight */}
      {rank >= 2 ? <Animated.View style={{ position: 'absolute', left: finishX, top: TRACK_TOP + TRACK_H / 2, height: 2, width: w, backgroundColor: '#fff', opacity: fx.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.8, 0] }), transform: [{ scaleX: fx }] }} /> : null}
      {/* the rival you pass */}
      {rank >= 1 ? <Animated.View style={{ position: 'absolute', top: TRACK_TOP + 4, transform: [{ translateX: rivalX }] }}><Car color="#5B5E6B" width={96} /></Animated.View> : null}
      {/* your car */}
      <Animated.View style={{
        position: 'absolute', top: TRACK_TOP + TRACK_H - 44,
        transform: [
          { translateX: carX },
          { translateY: spin.interpolate({ inputRange: [0, 1], outputRange: [0, 28] }) },
          { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '700deg'] }) },
        ],
      }}>
        <Car color={c.primary} drs={drs.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-28deg'] })} />
        {rank >= 2 ? bits.slice(0, 10).map((b, i) => (
          <Animated.View key={i} style={{ position: 'absolute', left: -6 - b.x * 40, top: 30, width: 3, height: 3, backgroundColor: i % 2 ? c.gold : '#FF8A3D', opacity: fx.interpolate({ inputRange: [0, 0.2, 0.8], outputRange: [0, 1, 0] }), transform: [{ translateX: fx.interpolate({ inputRange: [0, 1], outputRange: [0, -30 - b.y * 40] }) }, { translateY: fx.interpolate({ inputRange: [0, 1], outputRange: [0, 6 - b.y * 14] }) }] }} />
        )) : null}
      </Animated.View>
      {/* smoke and gravel spray when it goes wrong */}
      {tier === 'wrong' ? [0, 1, 2, 3].map((i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: w / 2 - 10 + i * 14, top: TRACK_TOP + TRACK_H - 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(200,200,205,0.45)', opacity: spin.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.9, 0.3] }), transform: [{ scale: spin.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.8 + i * 0.2] }) }, { translateY: spin.interpolate({ inputRange: [0, 1], outputRange: [10, -26 - i * 6] }) }] }} />
      )) : null}
      {/* camera flashes */}
      {rank >= 0 ? bits.slice(0, 6 + rank * 3).map((b, i) => (
        <Animated.View key={`f${i}`} style={{ position: 'absolute', left: b.x * w, top: 10 + b.y * 110, width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff', opacity: fx.interpolate({ inputRange: [0, (i % 5) / 5, (i % 5) / 5 + 0.06, 1], outputRange: [0, 0, 1, 0], extrapolate: 'clamp' }) }} />
      )) : null}
      {/* the big one: whiteout, the chequered flag, confetti */}
      {rank >= 3 ? <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#fff', opacity: flash }} /> : null}
      {rank >= 4 ? (
        <Animated.View style={{ position: 'absolute', left: finishX - 24, top: TRACK_TOP - 70, transform: [{ rotate: fx.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['-12deg', '14deg', '-12deg', '14deg', '0deg'] }) }] }}>
          <View style={{ width: 3, height: 66, backgroundColor: '#ddd', position: 'absolute', left: 0 }} />
          <View style={{ marginLeft: 3, width: 40, height: 28, flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: 35 }, (_, i) => <View key={i} style={{ width: 40 / 7, height: 28 / 5, backgroundColor: (Math.floor(i / 7) + i) % 2 ? '#111' : '#fff' }} />)}
          </View>
        </Animated.View>
      ) : null}
      {rank >= 4 ? bits.map((b, i) => (
        <Animated.View key={`c${i}`} style={{ position: 'absolute', left: b.x * w, top: -10, width: 6, height: 9, backgroundColor: b.color, opacity: fx.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0.6] }), transform: [{ translateY: fx.interpolate({ inputRange: [0, 1], outputRange: [0, 120 + b.y * 140] }) }, { rotate: fx.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 400}deg`] }) }] }} />
      )) : null}
      {/* the verdict */}
      <Animated.View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 12, bottom: 12, opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }, { skewX: '-10deg' }] }}>
        <View style={{ backgroundColor: tier === 'wrong' ? '#3A3B47' : rank >= 3 ? c.push : rank >= 1 ? c.good : c.text, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 20, color: tier === 'wrong' ? c.text : c.bg, textTransform: 'uppercase' }}>{label}{points ? `  +${points}` : ''}</Text>
        </View>
      </Animated.View>
    </View>
  );
});
