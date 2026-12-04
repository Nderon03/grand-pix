/** "Your season": opens the shareable recap for the current season. */
import React, { useMemo, useState } from 'react';
import { useCareer, useCurrentSeason, useEventTierState, useMyGroups, useStandings, useWeekends } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { ordinal, recapNumbers } from '@/lib/recap';
import { useAuth } from '@/providers/AuthProvider';
import { Helmet } from './Art';
import { SeasonRecap, type Recap } from './SeasonRecap';
import { Button } from './ui';
import { c } from '@/theme/tokens';

export function RecapButton() {
  const { profile, userId } = useAuth();
  const [open, setOpen] = useState(false);
  const season = useCurrentSeason().data;
  const weekends = useWeekends(season?.id);
  const career = useCareer(userId ?? undefined);
  const { tier, occasions } = useEventTierState(userId ?? undefined);
  const board = useStandings(open ? season?.id : undefined, null, 'global');
  const groups = useMyGroups();
  const group = [...(groups.data ?? [])].sort((a, b) => b.members - a.members)[0];
  const gboard = useStandings(open && group ? season?.id : undefined, null, group?.id ?? 'none');

  const recap = useMemo((): Recap | null => {
    if (!profile || !userId || !season) return null;
    const names = new Map((weekends.data ?? []).map((w) => [w.id, w.name]));
    const n = recapNumbers(career.rows.filter((r) => names.has(r.weekend_id)));
    const rankIn = (t: { user_id: string; points: number }[]) => {
      const me = t.find((r) => r.user_id === userId);
      return me ? t.filter((r) => r.points > me.points).length + 1 : null;
    };
    const rank = rankIn(board.data);
    // the table's points include season picks, so the card agrees with the table
    const total = board.data.find((r) => r.user_id === userId)?.points ?? n.points;
    const grank = group ? rankIn(gboard.data) : null;
    const moments: Recap['moments'] = [];
    if (n.bestWeekend) moments.push({ icon: 'flag', title: `${names.get(n.bestWeekend.id) ?? 'A weekend'}: ${n.bestWeekend.points} pts`, detail: 'Your best weekend' });
    if (n.boldest) moments.push({ icon: 'flash', title: `Only ${Math.max(1, Math.round(n.boldest.share * 100))}% saw it coming`, detail: `Your boldest call, ${names.get(n.boldest.weekend) ?? 'this season'}` });
    if (n.exactPodiums) moments.push({ icon: 'podium', title: `${n.exactPodiums} exact podium${n.exactPodiums === 1 ? '' : 's'}`, detail: 'Top three, in order' });
    else if (n.sendIts) moments.push({ icon: 'rocket', title: `${n.sendIts} Send It${n.sendIts === 1 ? '' : 's'} landed`, detail: 'Long shots that came in' });
    return {
      brand: 'GRAND PIX',
      season: `${season.year} SEASON`,
      ongoing: Date.parse(season.ends_at) > Date.now(),
      name: profile.display_name,
      position: rank ? { big: ordinal(rank), line: `of ${board.data.length.toLocaleString()} on the grid` } : null,
      also: grank && group ? `${ordinal(grank)} of ${gboard.data.length} in ${group.name}` : null,
      stats: [
        { label: 'Points', value: String(total) },
        { label: 'Hit rate', value: `${Math.round(n.hitRate * 100)}%` },
        { label: 'Send Its landed', value: String(n.sendIts) },
        { label: career.info.title, value: `Level ${career.info.level}` },
      ],
      moments,
      footer: 'Call every session. Free to play.',
      colors: [c.primary, '#120708', '#F5C542'],
    };
  }, [profile, userId, season, weekends.data, career.rows, career.info, board.data, gboard.data, group]);

  if (!profile) return null;
  return (
    <>
      <Button variant="secondary" icon="images-outline" title="Your season, as a story" onPress={() => setOpen(true)} />
      {open && recap ? (
        <SeasonRecap r={recap} hero={<Helmet name={profile.display_name} look={lookFor(profile, career.info.level, occasions, tier)} size={132} backdrop={false} />} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
