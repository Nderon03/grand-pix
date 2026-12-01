/**
 * Career pieces: the helmet with its level border, and the lap track (grid → three sectors →
 * chequered flag) that replaces a ladder. Used in the Garage and on everyone's driver profile.
 */
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Mono } from './ui';
import { BORDER_COLOR, LEVELS, SECTORS, type LevelInfo } from '@/lib/progress';
import type { Look } from '@/lib/cosmetics';
import { Helmet } from './DriverCard';
import { c, font, radius, space } from '@/theme/tokens';

const native = Platform.OS !== 'web';

/** The helmet with its border: bronze, silver, gold, purple, then chequered for a Legend (★ = Legend laps). */
/** `streak`: weekends in a row — a flame with the count from 2. */
export function LevelAvatar({ name, info, size = 56, streak = 0, look }: { name: string; info: LevelInfo; size?: number; streak?: number; look?: Look }) {
  const ring = Math.max(3, Math.round(size * 0.07));
  const outer = size + ring * 2;
  const chequered = info.border === 'chequered';
  const n = 8; // squares across, for the chequered ring
  return (
    <View accessibilityLabel={`${name}, ${info.title}`} style={{ width: outer, height: outer }}>
      <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: outer / 2, overflow: 'hidden', backgroundColor: BORDER_COLOR[info.border] }}>
        {chequered
          ? Array.from({ length: n * n }, (_, k) => (
              <View key={k} style={{ position: 'absolute', left: (k % n) * (outer / n), top: Math.floor(k / n) * (outer / n), width: outer / n + 0.5, height: outer / n + 0.5, backgroundColor: ((k % n) + Math.floor(k / n)) % 2 ? '#0B0B0E' : '#F2F2F5' }} />
            ))
          : null}
      </View>
      <View style={{ position: 'absolute', left: ring, top: ring, borderRadius: size / 2, backgroundColor: c.bg }}>
        {look ? <Helmet name={name} look={look} size={size} /> : <Avatar name={name} size={size} />}
      </View>
      {streak >= 2 ? (
        <View accessibilityLabel={`${streak} weekends in a row`} style={{ position: 'absolute', right: -4, top: -2, backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: 4, paddingVertical: 1, flexDirection: 'row', alignItems: 'center', gap: 1, borderWidth: 1.5, borderColor: c.bg }}>
          <Ionicons name="flame" size={size < 40 ? 8 : 10} color="#fff" />
          <Text style={{ fontFamily: font.mono, fontSize: size < 40 ? 9 : 10.5, color: '#fff' }}>{streak}</Text>
        </View>
      ) : null}
      {info.legendLaps > 0 ? (
        <View style={{ position: 'absolute', right: -4, bottom: -2, backgroundColor: c.gold, borderRadius: radius.pill, paddingHorizontal: 5, paddingVertical: 1, flexDirection: 'row', alignItems: 'center', gap: 1 }}>
          <Ionicons name="star" size={9} color={c.onGold} />
          <Text style={{ fontFamily: font.mono, fontSize: 10, color: c.onGold }}>{info.legendLaps}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** One lap = one level: the car goes round three sectors to the chequered flag. */
export function CareerTrack({ info, compact }: { info: LevelInfo; compact?: boolean }) {
  const pos = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (reduce) pos.setValue(info.progress);
      else Animated.timing(pos, { toValue: info.progress, duration: 900, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    });
  }, [info.progress, pos]);
  const left = pos.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const top = info.level === LEVELS.length;
  return (
    <View style={{ gap: space(2) }} accessibilityLabel={`${info.title}: ${Math.round(info.progress * 100)}% of the lap, ${info.toNext} XP to ${info.nextTitle}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Mono size={11} color={c.faint}>{top ? `LEGEND${info.legendLaps ? ` · ★${info.legendLaps}` : ''}` : `LEVEL ${info.level} OF ${LEVELS.length}`}</Mono>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: compact ? 18 : 22, color: c.text }}>{info.title}</Text>
        </View>
        <Mono size={11.5} color={c.muted}>{info.xp.toLocaleString()} XP</Mono>
      </View>

      {/* the track: grid on the left, three sectors, the chequered flag on the right */}
      <View style={{ height: 22, justifyContent: 'center' }}>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border, overflow: 'hidden', marginRight: 16 }}>
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: left, backgroundColor: top ? c.gold : c.primary }} />
          {Array.from({ length: SECTORS - 1 }, (_, i) => (
            <View key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: `${((i + 1) / SECTORS) * 100}%`, width: 2, backgroundColor: c.bg }} />
          ))}
        </View>
        <View style={{ position: 'absolute', right: 0, width: 14, height: 18, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 2, overflow: 'hidden' }}>
          {Array.from({ length: 12 }, (_, k) => <View key={k} style={{ width: 4.66, height: 4.5, backgroundColor: (k % 3 + Math.floor(k / 3)) % 2 ? '#0B0B0E' : '#F2F2F5' }} />)}
        </View>
        <Animated.View style={{ position: 'absolute', left, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: c.bg, borderWidth: 2, borderColor: top ? c.gold : c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="car-sport" size={10} color={top ? c.gold : c.primary} />
        </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Mono size={11} color={c.faint}>SECTOR {Math.min(SECTORS, info.sectors + 1)}/{SECTORS}</Mono>
        <Mono size={11} color={c.muted}>{info.toNext.toLocaleString()} XP TO {info.nextTitle.toUpperCase()}</Mono>
      </View>

      {compact ? null : (
        // the whole career at a glance: one segment per level
        <View style={{ flexDirection: 'row', gap: 3, marginTop: space(1) }}>
          {LEVELS.map((l, i) => (
            <View key={l.title} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < info.level - 1 ? c.good : i === info.level - 1 ? (top ? c.gold : c.primary) : c.borderStrong }} />
          ))}
        </View>
      )}
    </View>
  );
}
