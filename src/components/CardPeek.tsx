/**
 * Card peek: tap anyone in a table and their card pops up right there (tilt it, see their look),
 * with a way through to their full profile. Mounted once at the root; `peek(id)` opens it.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Modal, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useAllDrivers, useCareer, useDriverProfile, useEventTierState } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { badgesFor } from '@/lib/badges';
import { DriverCard } from './DriverCard';
import { Button } from './ui';
import { c, font, space } from '@/theme/tokens';

let open: ((id: string) => void) | null = null;
/** show someone's card over the current screen (their profile page if the peek isn't mounted) */
export const peek = (id: string) => (open ? open(id) : router.push(`/driver/${id}`));

export function CardPeekHost() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    open = setId;
    return () => { open = null; };
  }, []);
  return id ? <Peek id={id} onClose={() => setId(null)} /> : null;
}

function Peek({ id, onClose }: { id: string; onClose: () => void }) {
  const driver = useDriverProfile(id);
  const career = useCareer(id);
  const { tier, occasions, ready: eventsReady } = useEventTierState(id);
  const drivers = useAllDrivers();
  const { width } = useWindowDimensions();
  const cardW = Math.min(440, width - space(8));
  const pop = useRef(new Animated.Value(0)).current;
  const d = driver.data;
  const ready = !!d && !career.isLoading && eventsReady;
  useEffect(() => {
    if (ready) Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [ready, pop]);
  const badges = badgesFor(career.rows);
  const shown = d ? (d.showcase ?? []).map((k) => badges.find((b) => b.key === k)).filter((b): b is (typeof badges)[number] => !!b && !!b.tier) : [];
  const look = d ? lookFor(d, career.info.level, [...badges, ...occasions], tier) : null;
  const view = () => { onClose(); router.push(`/driver/${id}`); };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(6,6,10,0.84)', alignItems: 'center', justifyContent: 'center', padding: space(4) }}>
        {ready && look && d ? (
          <Animated.View style={{ alignItems: 'center', gap: space(3), opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] }}>
            {/* taps on the card itself shouldn't close it (you can tilt it) */}
            <Pressable onPress={() => {}} accessible={false}>
              <DriverCard width={cardW} name={d.display_name} username={d.username} look={look} info={career.info} streak={career.streak.current} badges={shown} favDriverName={drivers.data?.find((x) => x.id === look.favDriver)?.name} />
            </Pressable>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 13, letterSpacing: 1.5, color: c.gold }}>LEVEL {career.info.level} · {career.info.title.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Button title="View profile" icon="person-outline" onPress={view} />
              <Button title="Close" variant="secondary" onPress={onClose} />
            </View>
          </Animated.View>
        ) : driver.isError ? (
          <Text style={{ color: c.muted, fontFamily: font.body }}>Couldn’t load their card. Tap to close.</Text>
        ) : (
          <ActivityIndicator color={c.gold} />
        )}
      </Pressable>
    </Modal>
  );
}
