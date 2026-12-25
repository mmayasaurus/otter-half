// The couple's tide: seven mooring posts, water up to where you both are, and one line about it.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Avatar } from '@/core/ui';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import type { People } from '../hooks/usePeople';
import { thresholds } from '../logic/score';
import type { Tide } from '../logic/score';
import type { Rank } from '../types';

export interface TideGaugeProps {
  tide: Tide;
  /** where the water stands first; it then climbs to the present score */
  startRank: number | null;
  rankUp: { rank: Rank; key: number } | null;
  status: ReactNode;
  /** left out on private rounds */
  people?: People;
  partnerHere?: boolean;
}

export function TideGauge({ tide, startRank, rankUp, status, people, partnerHere }: TideGaugeProps) {
  const still = useReducedMotion();
  const posts = thresholds(Math.max(7, tide.max));
  const level = Math.min(1, tide.max > 0 ? tide.score / tide.max : 0);
  const from = startRank === null ? 0 : Math.min(level, posts[startRank - 1] / posts[6]);
  // One frame at the level this phone showed last, then up: the climb that happened meanwhile plays once.
  const [climbing, setClimbing] = useState(false);
  useEffect(() => {
    if (startRank === null) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setClimbing(true)));
    return () => cancelAnimationFrame(frame);
  }, [startRank]);
  const water = climbing || still ? level : from;
  const members = people ? [people.me, people.partner].filter((m) => m !== null) : [];
  return (
    <section className="wan-gauge" data-brimming={tide.brimming ? 'true' : undefined} data-still={still ? 'true' : undefined}>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h2 key={rankUp?.key ?? 0} className="wan-rank font-display text-2xl leading-tight text-ink" data-up={rankUp ? 'true' : undefined}>
            {rankName(tide.rank)}
          </h2>
          <p className="text-sm text-ink-2 tabular-nums">{copy.scoreOf(tide.score, tide.max)}</p>
        </div>
        {members.length > 0 && (
          <ul className="flex items-center gap-3">
            {members.map((m) => (
              <li key={m.id} className="wan-count" data-beckon={tide.brimming && m.id === people?.partner?.id && !still ? 'true' : undefined}>
                <Avatar member={m} size={32} presence={m.id !== people?.me.id && partnerHere} decorative />
                <span className="sr-only">{m.name}: {copy.words(tide.counts[m.id] ?? 0)}</span>
                <span aria-hidden="true" className="font-bold text-ink tabular-nums">{tide.counts[m.id] ?? 0}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div
        className="wan-bar"
        role="progressbar"
        aria-label="Tide"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={tide.pct}
        aria-valuetext={copy.gaugeText(rankName(tide.rank), tide.pct, tide.score, tide.max)}
      >
        <span className="wan-water" style={{ transform: `scaleX(${water})` }} />
        <span className="wan-crest" style={{ left: `${water * 100}%` }} data-low={water < 0.02 ? 'true' : undefined} />
        {posts.map((at, i) => (
          <i key={i} className="wan-post" data-wet={water >= at / posts[6] ? 'true' : undefined} style={{ left: `${(at / posts[6]) * 100}%` }} />
        ))}
      </div>
      <p className="wan-status text-sm text-ink-2">{status}</p>
    </section>
  );
}
