import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button } from './ui';
import { PixMark } from './Logo';
import { Walkthrough, type Slide } from './Walkthrough';
import { c, font, space } from '@/theme/tokens';

// v2: updated walkthrough, shown once more to everyone
const KEY = 'seen-intro-v2';

const SLIDES: Slide[] = [
  {
    icon: 'flag', color: c.primary, title: 'Pix are picks.',
    body: 'You know what a Prix is. Here is how it works, in twenty seconds.',
    hero: (
      <View style={{ alignItems: 'center', gap: space(4) }}>
        <PixMark size={110} />
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 40, color: c.text }}>GRAND <Text style={{ color: c.primary }}>PIX</Text></Text>
      </View>
    ),
  },
  { icon: 'hand-left-outline', color: c.primary, title: 'Call the weekend', body: 'Pole, podium, fastest lap, safety car, inters or wets, Driver of the Day. Picks stay secret until Parc Fermé.' },
  { icon: 'flash', color: c.push, title: 'Push Lap', body: 'One per section. Your all-in pick. ×2 if you’re right, up to ×3 if hardly anyone saw it. Crash out on a safe pick and it costs you.' },
  { icon: 'trophy-outline', color: c.gold, title: 'Call the champions', body: 'Before the season: Drivers’ and Constructors’ Champion. Once picked, it’s final, and the earlier you call it, the more it pays.' },
  { icon: 'git-branch-outline', color: c.push, title: 'Outside Line', body: 'The daily trivia lap. Five corners, one go at each. Name an answer nobody else will: the rarer it is, the more it scores.' },
  { icon: 'skull-outline', color: c.primary, title: 'Survivor', body: 'Each race, pick one driver to finish on the podium: tap them, then Confirm. No driver twice a season. Miss and you’re out. Last one standing wins.' },
  { icon: 'car-sport-outline', color: c.good, title: 'Level up your car', body: 'Every weekend you play earns XP, with more for a Push Lap that lands, a long shot or an exact podium. Go from Karting to Legend and unlock liveries, finishes and effects in your Garage.' },
  { icon: 'bulb-outline', color: c.gold, title: 'Sports Brain', body: 'Booked It, Grand Pix and League of My Own share one sign-in. Play all three for one rating across wrestling, F1 and football; they’re linked on your Me tab.' },
  { icon: 'people-outline', color: c.primary, title: 'Bring your mates', body: 'Start a group in Groups and send the link. Take on a friend in a weekly battle: most points from Monday to Sunday wins.' },
];

/** Shown once, a moment after the first visit (after the splash). */
export function Intro() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      AsyncStorage.getItem(KEY).then((v) => live && setShow(!v)).catch(() => {});
    }, 2600);
    return () => { live = false; clearTimeout(t); };
  }, []);
  if (!show) return null;
  return <Walkthrough slides={SLIDES} done="Lights out, let’s go" onClose={() => { setShow(false); AsyncStorage.setItem(KEY, '1').catch(() => {}); }} />;
}

/** The same walkthrough, any time, from Me. */
export function HowItWorksButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button small variant="ghost" icon="help-circle-outline" title="How it works" onPress={() => setOpen(true)} />
      {open ? <Walkthrough slides={SLIDES} done="Got it" onClose={() => setOpen(false)} /> : null}
    </>
  );
}
