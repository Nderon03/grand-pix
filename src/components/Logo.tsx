import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View } from 'react-native';
import Svg, { Path, Polygon, Rect } from 'react-native-svg';
import { c, font } from '@/theme/tokens';

/**
 * The mark: a slanted red race badge with a bold italic P (for PIX), speed lines streaming in
 * behind it and a chequered corner. Original artwork — no F1 or team logos. Same drawing as the
 * app icon (assets/brand/mark.svg).
 */
export function PixMark({ size = 32, tile = c.primary, onDark = true }: { size?: number; tile?: string; onDark?: boolean }) {
  const fg = '#FFFFFF';
  return (
    <Svg width={size * 1.1} height={size} viewBox="0 0 110 100">
      <Polygon points="40,14 106,14 92,86 26,86" fill={tile} />
      <Polygon points="12,34 32,34 30,41 10,41" fill={tile} />
      <Polygon points="6,50 28,50 26,57 4,57" fill={tile} opacity={0.7} />
      <Polygon points="0,66 24,66 22,73 0,73" fill={tile} opacity={onDark ? 0.45 : 0.6} />
      <Polygon points="54,24 68,24 57,76 43,76" fill={fg} />
      <Path d="M63,30 H80 C96,30 94,56 76,56 H55" stroke={fg} strokeWidth={12} fill="none" />
      <Rect x={76} y={66} width={5} height={5} fill={fg} />
      <Rect x={86} y={66} width={5} height={5} fill={fg} />
      <Rect x={81} y={71} width={5} height={5} fill={fg} />
      <Rect x={71} y={71} width={5} height={5} fill={fg} />
    </Svg>
  );
}

/** Mark + italic wordmark, "PIX" in racing red. `bracket` shows the logo form GRAND P(R)IX. */
export function Logo({ size = 28, bracket = false }: { size?: number; bracket?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <PixMark size={size * 1.1} />
      <View style={{ transform: [{ skewX: '-10deg' }] }}>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: size * 1.05, color: c.text, letterSpacing: -0.3 }}>
          GRAND <Text style={{ color: c.primary }}>P{bracket ? <Text style={{ color: c.faint }}>(R)</Text> : null}IX</Text>
        </Text>
      </View>
    </View>
  );
}

/**
 * The intro: GRAND P(R)IX → the R is knocked out of its brackets → GRAND PIX.
 * "Pix" are picks, "Prix" is the Grand Prix — the joke lands once, here.
 */
/**
 * `plain` shows it as GRAND PRIX (the R in the same red, no brackets) so the punchline lands:
 * the R wobbles, gets knocked out, and the word closes up into GRAND PIX.
 */
/** Whether this visit's GRAND PRIX → GRAND PIX intro has already played (so it plays once). */
export const visit = { played: false };

export function WordmarkIntro({ size = 44, onDone, plain = false, delay = 700 }: { size?: number; onDone?: () => void; plain?: boolean; delay?: number }) {
  const shake = useRef(new Animated.Value(0)).current;
  const knock = useRef(new Animated.Value(0)).current; // the R flies out
  const close = useRef(new Animated.Value(0)).current; // the gap closes
  const [w, setW] = useState(0);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      if (reduce) { knock.setValue(1); close.setValue(1); onDone?.(); return; }
      Animated.sequence([
        Animated.delay(delay),
        // a little wobble first, like a car on the limit
        Animated.sequence([0.6, -0.6, 0.4, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 70, useNativeDriver: false }))),
        Animated.timing(knock, { toValue: 1, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: false }),
        Animated.timing(close, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.6)), useNativeDriver: false }),
      ]).start(() => onDone?.());
    });
    return () => { cancelled = true; };
  }, [knock, close, shake, onDone, delay]);
  const letter = plain ? c.primary : c.faint;
  const t = { fontFamily: font.displayHeavy, fontSize: size, lineHeight: size * 1.05, letterSpacing: 0.5 };
  return (
    <View accessible accessibilityLabel="Grand Pix" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <Text style={[t, { color: c.text }]}>GRAND </Text>
      <Text style={[t, { color: c.primary }]}>P</Text>
      <Animated.View style={{ width: w ? close.interpolate({ inputRange: [0, 1], outputRange: [w, 0] }) : undefined, height: t.lineHeight, overflow: 'visible' }}>
        <Animated.View
          onLayout={(e) => { if (!w) setW(e.nativeEvent.layout.width); }}
          style={{
            flexDirection: 'row', position: w ? 'absolute' : 'relative', top: 0, left: 0,
            opacity: knock.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          }}
        >
          {plain ? null : <Animated.Text style={[t, { color: c.faint, opacity: knock.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>(</Animated.Text>}
          <Animated.Text
            style={[t, {
              color: letter,
              transform: [
                { rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] }) },
                { translateY: knock.interpolate({ inputRange: [0, 1], outputRange: [0, size * 1.6] }) },
                { translateX: knock.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.5] }) },
                { rotate: knock.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '70deg'] }) },
              ],
            }]}
          >R</Animated.Text>
          {plain ? null : <Animated.Text style={[t, { color: c.faint, opacity: knock.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>)</Animated.Text>}
        </Animated.View>
      </Animated.View>
      <Text style={[t, { color: c.primary }]}>IX</Text>
    </View>
  );
}
