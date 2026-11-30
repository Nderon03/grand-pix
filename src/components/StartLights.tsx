/**
 * The start lights, used for the app's two big moments:
 *  - Confirm picks: five reds come on one by one … then they all turn GREEN. You're good to go.
 *  - Parc Fermé: five reds come on … then lights out. Picks are locked.
 * Plain Views + Animated (web and phones). Respects "Reduce motion".
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, P } from './ui';
import { c, font, radius, space } from '@/theme/tokens';

const native = Platform.OS !== 'web';
const buzz = (kind: 'tick' | 'go') => {
  if (Platform.OS === 'web') return;
  (kind === 'go' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => {});
};

export type LightState = 'off' | 'red' | 'green';

/** The gantry: five pods, each with two lamps (the top lamp is the one that lights). */
export function Gantry({ lit, state, size = 26 }: { lit: number; state: LightState; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.3, backgroundColor: '#07070A', padding: size * 0.3, borderRadius: size * 0.35, borderWidth: 1, borderColor: c.border }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const on = state === 'green' || (state === 'red' && i < lit);
        const col = state === 'green' ? c.lightGreen : c.light;
        return (
          <View key={i} style={{ gap: size * 0.22, backgroundColor: '#121218', padding: size * 0.16, borderRadius: size * 0.3 }}>
            {[0, 1].map((r) => (
              <View
                key={r}
                style={{
                  width: size, height: size, borderRadius: size / 2,
                  backgroundColor: on ? col : c.lightOff,
                  shadowColor: col, shadowOpacity: on ? 0.9 : 0, shadowRadius: on ? size * 0.6 : 0, shadowOffset: { width: 0, height: 0 },
                  elevation: on ? 6 : 0,
                }}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

/** Run the sequence: reds on one by one, then green (or out). */
function useLightSequence(run: boolean, finish: 'green' | 'off', onFinish?: () => void) {
  const [lit, setLit] = useState(0);
  const [state, setState] = useState<LightState>('off');
  useEffect(() => {
    if (!run) { setLit(0); setState('off'); return; }
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      if (reduce) { setLit(5); setState(finish === 'green' ? 'green' : 'off'); onFinish?.(); return; }
      setState('red');
      for (let i = 1; i <= 5; i++) timers.push(setTimeout(() => { setLit(i); buzz('tick'); }, i * 380));
      // like the real thing: a short, slightly unpredictable hold before the change
      timers.push(setTimeout(() => { setState(finish === 'green' ? 'green' : 'off'); buzz('go'); onFinish?.(); }, 5 * 380 + 450 + Math.random() * 300));
    });
    return () => { cancelled = true; timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, finish]);
  return { lit, state };
}

/**
 * "Picks confirmed": a full-screen moment. Five reds … GREEN. A plate stamps the message and a few
 * chequered sparks fly. Then clear next steps — no dead ends.
 */
export function LightsCelebration({ visible, title, body, primary, secondary }: {
  visible: boolean;
  title: string;
  body?: string;
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}) {
  const stamp = useRef(new Animated.Value(0)).current;
  const sparks = useRef(new Animated.Value(0)).current;
  const fadeIn = useRef(new Animated.Value(0)).current;
  const [green, setGreen] = useState(false);
  const { lit, state } = useLightSequence(visible, 'green', () => setGreen(true));
  const bits = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * Math.PI * 2, d: 80 + (i % 3) * 26, color: i % 2 ? '#FFFFFF' : c.lightGreen })), []);

  useEffect(() => {
    if (!visible) { [stamp, sparks, fadeIn].forEach((v) => v.setValue(0)); setGreen(false); return; }
    Animated.timing(fadeIn, { toValue: 1, duration: 180, useNativeDriver: native }).start();
  }, [visible, stamp, sparks, fadeIn]);
  useEffect(() => {
    if (!green) return;
    Animated.parallel([
      Animated.timing(stamp, { toValue: 1, duration: 280, easing: Easing.out(Easing.back(2.2)), useNativeDriver: native }),
      Animated.timing(sparks, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: native }),
    ]).start();
  }, [green, stamp, sparks]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={secondary?.onPress ?? primary.onPress}>
      <Animated.View style={{ flex: 1, backgroundColor: 'rgba(6,6,9,0.96)', alignItems: 'center', justifyContent: 'center', padding: space(6), opacity: fadeIn }}>
        <View style={{ width: '100%', maxWidth: 400, alignItems: 'center', gap: space(6) }}>
          <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 120 }}>
            {bits.map((b, i) => (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute', width: 7, height: 7, backgroundColor: b.color,
                  opacity: sparks.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    { translateX: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(b.a) * b.d * 1.6] }) },
                    { translateY: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(b.a) * b.d] }) },
                    { rotate: sparks.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 220}deg`] }) },
                  ],
                }}
              />
            ))}
            <Gantry lit={lit} state={state} size={24} />
          </View>
          <Animated.View accessibilityLiveRegion="polite" style={{ alignItems: 'center', opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }, { rotate: '-2deg' }] }}>
            <View style={{ backgroundColor: c.good, paddingHorizontal: space(4), paddingVertical: space(1.5), borderRadius: radius.sm }}>
              <Text style={{ fontFamily: font.displayHeavy, fontSize: 30, letterSpacing: 1, color: c.onGold }}>{title.toUpperCase()}</Text>
            </View>
          </Animated.View>
          <Animated.View style={{ width: '100%', gap: space(4), opacity: stamp }}>
            {body ? <P muted style={{ textAlign: 'center' }}>{body}</P> : null}
            <View style={{ gap: space(2) }}>
              <Button title={primary.label} onPress={primary.onPress} />
              {secondary ? <Button title={secondary.label} variant="ghost" onPress={secondary.onPress} /> : null}
            </View>
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
}

/** Parc Fermé banner: the reds come on … and go out. Plays once each time it appears. */
export function LightsOut({ caption }: { caption: string }) {
  const { lit, state } = useLightSequence(true, 'off');
  const done = state === 'off' && lit === 5;
  return (
    <View style={{ alignItems: 'center', gap: space(3), paddingVertical: space(4), backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border }}>
      <Gantry lit={lit} state={state} size={14} />
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, color: done ? c.text : c.muted, letterSpacing: 0.6 }}>{done ? 'LIGHTS OUT' : 'PARC FERMÉ'}</Text>
      <P muted style={{ fontSize: 13, textAlign: 'center', paddingHorizontal: space(4) }}>{caption}</P>
    </View>
  );
}
