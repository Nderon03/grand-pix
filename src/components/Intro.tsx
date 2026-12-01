import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button, Card, Label, P, Row, Strong } from './ui';
import { c, font, space } from '@/theme/tokens';

const KEY = 'seen-intro-v1';
const STEPS: [React.ComponentProps<typeof Ionicons>['name'], string, string, string][] = [
  ['hand-left-outline', c.primary, 'Call the weekend', 'Pole, podium, fastest lap, safety car, inters or wets, Driver of the Day. Picks stay secret until Parc Fermé.'],
  ['flash', c.push, 'Push Lap', 'One per section — your all-in pick. ×2 if you’re right, up to ×3 if hardly anyone saw it. Crash out on a safe pick and it costs you.'],
  ['trophy-outline', c.gold, 'Call the champions', 'Before the season: Drivers’ and Constructors’ Champion. Once picked, it’s final — and the earlier you call it, the more it pays.'],
];

/** Shown once, on the first visit: how it works. */
export function Intro() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => setShow(!v)).catch(() => setShow(false));
  }, []);
  if (!show) return null;
  const done = () => {
    setShow(false);
    AsyncStorage.setItem(KEY, '1').catch(() => {});
  };
  return (
    <Card style={{ gap: space(4) }}>
      <View style={{ alignItems: 'center', paddingVertical: space(3) }}>
        {/* the GRAND PRIX → GRAND PIX joke already played on the splash */}
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 40, color: c.text }}>GRAND <Text style={{ color: c.primary }}>PIX</Text></Text>
        <P faint style={{ fontSize: 12.5, marginTop: space(2) }}>Pix are picks. You know what a Prix is.</P>
      </View>
      <Label color={c.primary}>How it works</Label>
      {STEPS.map(([icon, color, title, body], i) => (
        <Row key={title} gap={3} style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: `${color}22`, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={17} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Strong>{i + 1}. {title}</Strong>
            <P muted style={{ fontSize: 14 }}>{body}</P>
          </View>
        </Row>
      ))}
      <Button title="Lights out — let’s go" onPress={done} />
    </Card>
  );
}
