import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View } from 'react-native';
import { P } from './ui';
import { c, font, radius, space } from '@/theme/tokens';

const native = Platform.OS !== 'web';
const COLS = 14;
const ROWS = 4;
const SQ = 11;

/**
 * A waving chequered flag: a ripple runs along the cloth a few times, then it hangs still.
 * Shown when a section's picks lock and when its results are in.
 */
export function ChequeredFlag({ title, caption }: { title: string; caption?: string }) {
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let anim: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (reduce) return;
      anim = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: native }), { iterations: 3 });
      anim.start();
    });
    return () => anim?.stop();
  }, [wave]);

  return (
    <View accessible accessibilityLabel={`${title}. ${caption ?? ''}`} style={{ alignItems: 'center', gap: space(3), paddingVertical: space(5), backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        {/* the pole */}
        <View style={{ width: 3, height: ROWS * SQ + 26, backgroundColor: c.muted, borderRadius: 2, marginRight: 1 }} />
        {Array.from({ length: COLS }, (_, col) => {
          // each column lags the one before it, so the ripple travels away from the pole
          const shift = col / COLS;
          const phase = (t: number) => Math.sin(2 * Math.PI * (t - shift)) * (2 + col * 0.45);
          const steps = [0, 0.25, 0.5, 0.75, 1];
          return (
            <Animated.View
              key={col}
              style={{
                transform: [{ translateY: wave.interpolate({ inputRange: steps, outputRange: steps.map(phase) }) }],
                opacity: wave.interpolate({ inputRange: steps, outputRange: steps.map((t) => 0.82 + 0.18 * Math.cos(2 * Math.PI * (t - shift))) }),
              }}
            >
              {Array.from({ length: ROWS }, (_, row) => (
                <View key={row} style={{ width: SQ, height: SQ, backgroundColor: (row + col) % 2 ? '#0B0B0E' : '#F2F2F5' }} />
              ))}
            </Animated.View>
          );
        })}
      </View>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, color: c.text, letterSpacing: 0.6 }}>{title.toUpperCase()}</Text>
      {caption ? <P muted style={{ fontSize: 13, textAlign: 'center', paddingHorizontal: space(4) }}>{caption}</P> : null}
    </View>
  );
}
