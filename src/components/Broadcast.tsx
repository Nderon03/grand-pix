/**
 * The pieces that make GRAND PIX look like race weekend TV rather than a quiz app:
 *  - SessionClock: a live, ticking countdown to Parc Fermé in timing-screen digits
 *  - LapBar: your weekend drawn as one lap, each section a sector, coloured like sector times
 *    (purple = confirmed with a Push Lap, green = confirmed, yellow = in progress, grey = locked)
 *  - RaceControl: spoiler-free status messages in the style of the race director's feed
 *  - TimingTower: standings as the tower on the left of the broadcast — code, gap to leader
 *  - DriverTag: a driver as the timing screen shows them, team colour bar + three-letter code
 */
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Label, Mono, P, Row, Strong } from './ui';
import { peek } from './CardPeek';
import { TierPip } from './TierRing';
import { useTiers } from '@/lib/data';
import type { LeaderRow } from '@/lib/types';
import { c, driverCode, font, radius, space, teamColor } from '@/theme/tokens';

// ── Session clock ───────────────────────────────────────────────────────────────────────────
export function useTick(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function clockParts(target: string, now: number) {
  const ms = Math.max(0, Date.parse(target) - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const sec = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { d, text: `${d > 0 ? `${d}D ` : ''}${pad(h)}:${pad(m)}:${pad(sec)}`, done: ms === 0 };
}

export function SessionClock({ target, label, color }: { target: string; label: string; color: string }) {
  const now = useTick(1000);
  const { text, done } = clockParts(target, now);
  return (
    <View style={{ backgroundColor: '#07080B', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <View style={{ height: 3, backgroundColor: color }} />
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space(3.5), paddingVertical: space(3) }}>
        <View>
          <Label color={color}>{label}</Label>
          <Label style={{ fontSize: 10 }}>{done ? 'Picks are locked' : 'Parc Fermé in'}</Label>
        </View>
        <Mono size={28} color={done ? c.muted : c.text} style={{ letterSpacing: 1 }}>{done ? 'LOCKED' : text}</Mono>
      </Row>
    </View>
  );
}

// ── Lap bar ─────────────────────────────────────────────────────────────────────────────────
export type SectorState = 'push' | 'confirmed' | 'started' | 'empty' | 'locked' | 'settled';
export const SECTOR_COLOR: Record<SectorState, string> = {
  push: c.push, confirmed: c.good, started: c.caution, empty: c.raised, locked: '#3A3B47', settled: c.text,
};

/** The weekend as one lap. Tap a sector to open that section. */
export function LapBar({ sectors, current, onSelect }: {
  sectors: { id: string; label: string; short: string; state: SectorState; sub: string }[];
  current?: string;
  onSelect?: (id: string) => void;
}) {
  return (
    <View style={{ gap: space(1.5) }}>
      <Row gap={1} style={{ alignItems: 'stretch' }}>
        {sectors.map((s, i) => {
          const on = s.id === current;
          return (
            <Pressable
              key={s.id}
              accessibilityRole={onSelect ? 'tab' : undefined}
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${s.label}, ${s.sub}`}
              onPress={() => onSelect?.(s.id)}
              style={{ flex: 1, gap: 5 }}
            >
              <View style={{ height: on ? 10 : 7, backgroundColor: SECTOR_COLOR[s.state], transform: [{ skewX: '-20deg' }], borderTopLeftRadius: i === 0 ? 3 : 0, opacity: on || !onSelect ? 1 : 0.75 }} />
              <Row gap={1}>
                <Mono size={11} color={on ? c.text : c.faint}>{s.short}</Mono>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodySemi, fontSize: 12, color: on ? c.text : c.muted, textTransform: 'uppercase' }}>{s.label}</Text>
              </Row>
              <Text numberOfLines={1} style={{ fontFamily: font.monoRegular, fontSize: 10.5, color: c.faint }}>{s.sub}</Text>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}

// ── Race control ────────────────────────────────────────────────────────────────────────────
export interface RCMessage { time: string; text: string; tone?: 'info' | 'caution' | 'good' | 'push' }

export function RaceControl({ messages }: { messages: RCMessage[] }) {
  if (!messages.length) return null;
  const tone = { info: c.muted, caution: c.caution, good: c.good, push: c.push };
  return (
    <View style={{ backgroundColor: '#07080B', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <Row style={{ backgroundColor: c.caution, paddingHorizontal: space(3), paddingVertical: 4 }} gap={2}>
        <Ionicons name="radio" size={13} color={c.onGold} />
        <Text style={{ fontFamily: font.bodySemi, fontSize: 11.5, letterSpacing: 1.6, color: c.onGold }}>RACE CONTROL</Text>
      </Row>
      {messages.slice(0, 4).map((m, i) => (
        <Row key={i} gap={3} style={{ paddingHorizontal: space(3), paddingVertical: space(2), borderTopWidth: i ? 1 : 0, borderTopColor: c.border, alignItems: 'flex-start' }}>
          <Mono size={11.5} color={c.faint} style={{ marginTop: 2 }}>{m.time}</Mono>
          <Text style={{ flex: 1, fontFamily: font.mono, fontSize: 12, lineHeight: 17, color: tone[m.tone ?? 'info'], textTransform: 'uppercase' }}>{m.text}</Text>
        </Row>
      ))}
    </View>
  );
}

// ── Timing tower ────────────────────────────────────────────────────────────────────────────
/** Standings as the broadcast tower: position, colour, code, name, gap to the leader. */
export function TimingTower({ rows, me, limit = 25, sub }: { rows: LeaderRow[]; me?: string | null; limit?: number; sub?: (r: LeaderRow) => string }) {
  const leader = rows[0]?.points ?? 0;
  const mostSendIts = Math.max(0, ...rows.map((r) => r.bold_correct));
  const tiers = useTiers(rows.slice(0, limit).map((r) => r.user_id));
  return (
    <View style={{ backgroundColor: '#07080B', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      {rows.slice(0, limit).map((r, i) => {
        const pos = i + 1;
        const mine = r.user_id === me;
        const hue = [c.primary, '#4DA3FF', c.gold, c.good, c.push, c.bronze][[...r.display_name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 6];
        const code = (r.username || r.display_name).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
        return (
          // tap a row: that driver's profile (level, badges, head to head)
          <Pressable key={r.user_id} accessibilityRole="link" accessibilityLabel={`${r.display_name}, P${pos}, ${r.points} points. Open profile`} onPress={() => peek(r.user_id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, backgroundColor: pressed ? c.surfaceAlt : mine ? 'rgba(232,65,44,0.14)' : 'transparent' })}>
            <View style={{ width: 38, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: pos === 1 ? c.text : 'transparent' }}>
              <Mono size={15} color={pos === 1 ? c.bg : pos <= 3 ? c.text : c.muted}>{pos}</Mono>
            </View>
            <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: hue }} />
            <View style={{ flex: 1, paddingHorizontal: space(3), paddingVertical: space(2) }}>
              <Row gap={2}>
                <Mono size={15}>{code}</Mono>
                <TierPip tier={tiers.get(r.user_id)} />
                <Strong numberOfLines={1} style={{ flex: 1, fontSize: 13.5, color: c.muted }}>{r.display_name}{mine ? ' · you' : ''}</Strong>
              </Row>
              <P faint style={{ fontSize: 11.5 }} numberOfLines={1}>
                {sub ? sub(r) : `${r.correct} right${r.bold_correct ? ` · ${r.bold_correct} Send It${r.bold_correct > 1 ? 's' : ''}` : ''}${r.exact_podiums ? ` · ${r.exact_podiums} exact podium${r.exact_podiums > 1 ? 's' : ''}` : ''}`}
              </P>
            </View>
            {r.bold_correct > 0 && r.bold_correct === mostSendIts ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.push, marginRight: space(2) }} accessibilityLabel="Most Send Its" /> : null}
            <View style={{ width: 82, alignItems: 'flex-end', paddingRight: space(3) }}>
              <Mono size={15}>{r.points}</Mono>
              <Mono size={11} color={pos === 1 ? c.gold : c.faint}>{pos === 1 ? 'LEADER' : `+${leader - r.points}`}</Mono>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Drivers ─────────────────────────────────────────────────────────────────────────────────
/** A driver as the timing screen shows them: team colour bar, CODE, then the name. */
export function DriverTag({ name, teamId, team, size = 'md' }: { name: string; teamId?: string; team?: string; size?: 'sm' | 'md' | 'lg' }) {
  const big = size === 'lg';
  return (
    <Row gap={2}>
      <View style={{ width: big ? 5 : 4, height: big ? 34 : 26, backgroundColor: teamColor(teamId) }} />
      <View style={{ flex: 1 }}>
        <Row gap={2}>
          <Mono size={big ? 20 : size === 'sm' ? 13 : 15}>{driverCode(name)}</Mono>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodySemi, fontSize: big ? 16 : 14, color: c.text }}>{name}</Text>
        </Row>
        {team ? <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 11.5, color: c.faint }}>{team}</Text> : null}
      </View>
    </Row>
  );
}

/** Points as a sector time: purple for a Send It, green for right, red for a crashed Push. */
export function PointsBadge({ points, sendIt }: { points: number; sendIt?: boolean }) {
  const color = points < 0 ? c.bad : sendIt ? c.push : points > 0 ? c.good : c.faint;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, backgroundColor: `${color}22`, borderLeftWidth: 3, borderLeftColor: color }}>
      <Mono size={15} color={color}>{points > 0 ? `+${points}` : points === 0 ? '0' : points}</Mono>
    </View>
  );
}

export { Avatar };
