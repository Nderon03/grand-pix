/** A driver card you can turn over: the front as everyone sees it, their numbers on the back. */
import React from 'react';
import { backStats } from '@/lib/progress';
import type { ScoreRow } from '@/lib/types';
import { DriverCard, type DriverCardProps } from './DriverCard';
import { CardBack, Flip } from './CardBack';
import { tierFor } from './TierFrame';
import { radius } from '@/theme/tokens';

export function FlipCard({ rows, ...card }: DriverCardProps & { rows: ScoreRow[] }) {
  const { width, info, look } = card;
  const height = Math.round(width * 0.66);
  return (
    <Flip
      width={width}
      height={height}
      label={`${card.name}'s card`}
      front={<DriverCard {...card} />}
      back={
        <CardBack
          width={width} height={height} radius={radius.xl} tier={tierFor(info.level, info.legendLaps)} colors={look.livery.colors}
          name={card.name} username={card.username}
          levelLine={`LEVEL ${info.level} · ${info.title.toUpperCase()}${info.legendLaps ? ` ★${info.legendLaps}` : ''}`}
          progress={info.progress} toNext={`${info.toNext} XP to ${info.nextTitle}`}
          stats={backStats(rows)}
        />
      }
    />
  );
}
