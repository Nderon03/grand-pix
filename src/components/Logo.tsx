import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { c, font } from '@/theme/tokens';

/**
 * The mark: a red tile with a chequered X — the X of PIX, made of flag squares.
 * Same drawing as the app icon. No real-world logos, no car liveries.
 */
export function PixMark({ size = 32, tile = c.primary }: { size?: number; tile?: string }) {
  const n = 7; // squares along each diagonal
  const cell = 100 / (n + 2);
  const squares: { x: number; y: number; light: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const p = cell * (i + 1);
    squares.push({ x: p, y: p, light: i % 2 === 0 });
    if (i !== Math.floor(n / 2)) squares.push({ x: 100 - p - cell, y: p, light: i % 2 === 0 });
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x="0" y="0" width="100" height="100" rx="22" fill={tile} />
      {squares.map((s, i) => <Rect key={i} x={s.x} y={s.y} width={cell} height={cell} fill={s.light ? '#FFFFFF' : c.bg} />)}
    </Svg>
  );
}

/** Mark + wordmark. "PIX" in racing red. `bracket` shows the logo form GRAND P(R)IX. */
export function Logo({ size = 28, bracket = false }: { size?: number; bracket?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.4 }}>
      <PixMark size={size} />
      <Text style={{ fontFamily: font.displayHeavy, fontSize: size * 1.05, color: c.text, letterSpacing: 0.5 }}>
        GRAND <Text style={{ color: c.primary }}>P{bracket ? <Text style={{ color: c.faint }}>(R)</Text> : null}IX</Text>
      </Text>
    </View>
  );
}

/**
 * The intro: GRAND P(R)IX → the R is knocked out of its brackets → GRAND PIX.
 * "Pix" are picks, "Prix" is the Grand Prix — the joke lands once, here.
 */
export function WordmarkIntro({ size = 44, onDone }: { size?: number; onDone?: () => void }) {
  const knock = useRef(new Animated.Value(0)).current; // the R flies out
  const close = useRef(new Animated.Value(0)).current; // the gap closes
  const [w, setW] = useState(0);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      if (reduce) { knock.setValue(1); close.setValue(1); onDone?.(); return; }
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(knock, { toValue: 1, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: false }),
        Animated.timing(close, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.6)), useNativeDriver: false }),
      ]).start(() => onDone?.());
    });
    return () => { cancelled = true; };
  }, [knock, close, onDone]);
  const t = { fontFamily: font.displayHeavy, fontSize: size, lineHeight: size * 1.05, letterSpacing: 0.5 };
  return (
    <View accessible accessibilityLabel="Grand Pix" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <Text style={[t, { color: c.text }]}>GRAND </Text>
      <Text style={[t, { color: c.primary }]}>P</Text>
      <Animated.View style={{ width: w ? close.interpolate({ inputRange: [0, 1], outputRange: [w, 0] }) : undefined, overflow: 'visible' }}>
        <Animated.View
          onLayout={(e) => { if (!w) setW(e.nativeEvent.layout.width); }}
          style={{
            flexDirection: 'row', position: w ? 'absolute' : 'relative',
            opacity: knock.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          }}
        >
          <Animated.Text style={[t, { color: c.faint, opacity: knock.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>(</Animated.Text>
          <Animated.Text
            style={[t, {
              color: c.faint,
              transform: [
                { translateY: knock.interpolate({ inputRange: [0, 1], outputRange: [0, size * 1.6] }) },
                { translateX: knock.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.5] }) },
                { rotate: knock.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '70deg'] }) },
              ],
            }]}
          >R</Animated.Text>
          <Animated.Text style={[t, { color: c.faint, opacity: knock.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>)</Animated.Text>
        </Animated.View>
      </Animated.View>
      <Text style={[t, { color: c.primary }]}>IX</Text>
    </View>
  );
}
