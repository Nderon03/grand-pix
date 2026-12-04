/**
 * Won a weekend? The next time you open the app, you lift the winner's trophy. Checks the last
 * finished weekend (that you've revealed) against everyone and each of your groups; shown once
 * per win, on this device.
 */
import React, { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { supabase } from '@/lib/supabase';
import { q } from '@/lib/api';
import { useCareer, useMyGroups, useSettledWeekends } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { toppedBy } from '@/lib/weekwin';
import { useAuth } from '@/providers/AuthProvider';
import { TrophyLift } from './TrophyLift';
import { c, font } from '@/theme/tokens';

const SEEN = (uid: string) => `trophy-lift:${uid}`;

/** A race winner's trophy: a tall gold cup, ribbons in your livery, on a chequered plinth. */
export function RaceTrophy({ colors, size = 210, label }: { colors: string[]; size?: number; label: string }) {
  const [a, b] = [colors[0] ?? c.primary, colors[1] ?? '#FFFFFF'];
  return (
    <Svg width={size} height={size * 1.15} viewBox="0 0 100 115">
      <Defs>
        <LinearGradient id="rtg" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8A5A12" />
          <Stop offset="0.35" stopColor="#FFE08A" />
          <Stop offset="0.55" stopColor="#F5C542" />
          <Stop offset="1" stopColor="#7A4E0E" />
        </LinearGradient>
      </Defs>
      {/* handles */}
      <Path d="M28 22 C10 22 10 50 34 52" stroke="url(#rtg)" strokeWidth={5} fill="none" />
      <Path d="M72 22 C90 22 90 50 66 52" stroke="url(#rtg)" strokeWidth={5} fill="none" />
      {/* bowl */}
      <Path d="M24 14 L76 14 C76 44 66 58 50 60 C34 58 24 44 24 14 Z" fill="url(#rtg)" />
      <Ellipse cx={50} cy={14} rx={26} ry={4} fill="#FFE9A8" />
      <Ellipse cx={50} cy={14} rx={22} ry={2.6} fill="#9C6A16" />
      <Path d="M33 22 C33 40 38 50 46 54" stroke="#FFF6D6" strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.75} />
      {/* ribbons */}
      <Path d="M30 26 L70 26 L69 33 L31 33 Z" fill={a} />
      <Path d="M31 33 L69 33 L68 37 L32 37 Z" fill={b} />
      {/* stem */}
      <Path d="M46 60 L54 60 L56 78 L44 78 Z" fill="url(#rtg)" />
      <Ellipse cx={50} cy={68} rx={7} ry={2.2} fill="#FFE08A" />
      <Path d="M34 78 L66 78 L68 84 L32 84 Z" fill="url(#rtg)" />
      {/* chequered plinth */}
      <Rect x={26} y={84} width={48} height={22} rx={2} fill="#121317" />
      {Array.from({ length: 24 }, (_, i) => {
        const col = i % 12, row = Math.floor(i / 12);
        return (col + row) % 2 ? <Rect key={i} x={26 + col * 4} y={84 + row * 4} width={4} height={4} fill="#F2F2F2" /> : null;
      })}
      <Rect x={30} y={93} width={40} height={10} rx={1.5} fill="#E9C46A" />
      <SvgText x={50} y={100.6} fontSize={6.4} fontWeight="900" fontFamily={font.displayHeavy} fill="#3B2606" textAnchor="middle">{label}</SvgText>
    </Svg>
  );
}

export function WeekWin() {
  const { profile, userId } = useAuth();
  const career = useCareer(userId ?? undefined);
  const settled = useSettledWeekends();
  const groups = useMyGroups();
  const last = settled[settled.length - 1];
  const scores = useQuery({
    queryKey: ['weekend-win', last],
    enabled: !!last && !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const [rows, wk] = await Promise.all([
        q<{ user_id: string; group_id: string | null; points: number }[]>(supabase.from('scores').select('user_id, group_id, points').eq('weekend_id', last!)),
        q<{ name: string }[]>(supabase.from('weekends').select('name').eq('id', last!)),
      ]);
      return { rows, name: wk[0]?.name ?? 'the weekend' };
    },
  });
  const win = useMemo(() => {
    if (!scores.data || !groups.data || !userId) return null;
    const by = new Map<string, Map<string, number>>();
    for (const r of scores.data.rows) {
      const k = r.group_id ?? 'all';
      const m = by.get(k) ?? new Map<string, number>();
      m.set(r.user_id, (m.get(r.user_id) ?? 0) + Number(r.points));
      by.set(k, m);
    }
    // groups first (that's where the bragging is), then everyone
    const tables = [...groups.data.map((g) => ({ id: g.id, name: g.name })), { id: 'all', name: 'everyone' }];
    for (const t of tables) {
      const rows = [...(by.get(t.id) ?? new Map()).entries()].map(([user_id, points]) => ({ user_id, points }));
      if (rows.length < 2 || !toppedBy(rows, userId)) continue;
      const mine = rows.find((r) => r.user_id === userId)!;
      return { key: `${last}:${t.id}`, table: t.name, points: mine.points, shared: rows.filter((r) => r.points === mine.points).length > 1, weekend: scores.data.name };
    }
    return null;
  }, [scores.data, groups.data, userId, last]);

  const [show, setShow] = useState<typeof win>(null);
  useEffect(() => {
    if (!win || !userId) return;
    AsyncStorage.getItem(SEEN(userId)).then((seen) => { if (seen !== win.key) setShow(win); }).catch(() => {});
  }, [win, userId]);

  if (!show || !profile) return null;
  const close = () => { AsyncStorage.setItem(SEEN(userId!), show.key).catch(() => {}); setShow(null); };
  const look = lookFor(profile, career.info.level);
  return (
    <TrophyLift
      kicker="P1 · WEEKEND WINNER"
      title={`You won the ${show.weekend.replace(/ Grand Prix$/, ' GP')}`}
      sub={`${show.shared ? 'Joint top' : 'Top'} of ${show.table === 'everyone' ? 'the whole grid' : show.table} with ${show.points} pts`}
      cta="Spray the champagne"
      trophy={<RaceTrophy colors={look.livery.colors} label={profile.display_name.slice(0, 14).toUpperCase()} />}
      colors={['#F5C542', c.primary, '#FFFFFF', look.livery.colors[0], c.push]}
      onClose={close}
    />
  );
}
