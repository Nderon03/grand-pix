import React, { useCallback, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { PixMark, WordmarkIntro, visit } from './Logo';
import { c, space } from '@/theme/tokens';

/**
 * Every visit opens on the joke: GRAND PRIX → the R gets knocked out → GRAND PIX, then it fades
 * away into the app (which loads behind it). About two seconds; tap to skip. Reduced motion: skipped.
 */
export function Splash() {
  const [gone, setGone] = useState(visit.played);
  const fade = useRef(new Animated.Value(1)).current;
  const leave = useCallback(() => {
    visit.played = true;
    Animated.timing(fade, { toValue: 0, duration: 280, delay: 380, useNativeDriver: false }).start(() => setGone(true));
  }, [fade]);
  if (gone) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, backgroundColor: c.bg, zIndex: 100 }]}>
      <Pressable
        accessibilityLabel="Grand Pix. Tap to skip"
        onPress={() => { visit.played = true; setGone(true); }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) }}
      >
        <PixMark size={56} />
        <WordmarkIntro size={42} plain delay={650} onDone={leave} />
      </Pressable>
    </Animated.View>
  );
}
