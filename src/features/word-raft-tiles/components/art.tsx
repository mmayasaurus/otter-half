// Small original drawings: a sack for the bag, the finished raft, and how high the tide came.
import type { ReactNode } from 'react';
import { OtterAvatar } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import type { CoopRating } from '@/kits/word-tiles-kit';
import type { Player } from '../hooks/useGame';

export function SackGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-ink-2" aria-hidden="true">
      <path d="M9 7C5 10 3.5 14 4 17.5 4.3 20 6 21 8 21h8c2 0 3.7-1 4-3.5C20.5 14 19 10 15 7" className="fill-surface" />
      <path d="M8 3.5c1.3 1 2.7 1 4 0 1.3 1 2.7 1 4 0L15 7H9z" className="fill-shell-soft" />
      <path d="M8.5 7.5h7" />
      <path d="M9 14h6" className="stroke-ink-3" />
    </svg>
  );
}

const Waves = ({ y, className }: { y: number; className: string }) => (
  <path d={`M-10 ${y}q15-9 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0V130H-10z`} className={className} />
);

/** A plank raft on two waves, with a lash at each end. */
export function RaftArt({ width = 220, children }: { width?: number; children?: ReactNode }) {
  return (
    <svg viewBox="0 0 220 120" width={width} height={(width * 120) / 220} aria-hidden="true" className="block">
      <Waves y={86} className="fill-primary-soft" />
      <g strokeWidth="2" className="stroke-line-strong">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={30 + i * 32} y="72" width="31" height="15" rx="5" className={i % 2 ? 'fill-shell-soft' : 'fill-surface'} />
        ))}
        <path d="M50 70v19M54 70v19M166 70v19M170 70v19" className="stroke-ink-3" />
      </g>
      {children}
      <Waves y={98} className="fill-primary opacity-30" />
    </svg>
  );
}

const ON_THE_LAKE = 'absolute top-0';
/** Both otters on the finished raft. The winner holds the flag, a draw holds paws, a Build holds the flag together. */
export function RaftScene({ players, winner, word }: { players: readonly [Player, Player]; winner: 0 | 1 | 'draw' | 'both'; word: string | null }) {
  const mood = (seat: 0 | 1): OtterMood => (winner === 'draw' ? 'love' : winner === 'both' || winner === seat ? 'happy' : 'calm');
  const flagX = winner === 0 ? 44 : winner === 1 ? 176 : 110;
  return (
    <div className="rt-afloat relative mx-auto h-[120px] w-[220px]">
      <RaftArt>
        {winner !== 'draw' && word && (
          <g>
            <path d={`M${flagX} 74V14`} strokeWidth="3" strokeLinecap="round" className="stroke-line-strong" />
            <path
              d={winner === 1 ? `M${flagX} 14h-${word.length * 7 + 14}l6 8-6 8h${word.length * 7 + 14}z` : `M${flagX} 14h${word.length * 7 + 14}l-6 8 6 8H${flagX}z`}
              className="fill-accent"
            />
            <text
              x={flagX + ((winner === 1 ? -1 : 1) * (word.length * 7 + 8)) / 2} y="26" textAnchor="middle" fontSize="10.5" fontWeight="800"
              className="fill-accent-ink font-display"
            >
              {word.toUpperCase()}
            </text>
          </g>
        )}
        {winner === 'draw' && <path d="M96 66q14 8 28 0" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-ink-3" />}
      </RaftArt>
      <span className={ON_THE_LAKE} style={{ left: winner === 0 ? 54 : 46, top: 30 }}><OtterAvatar look={players[0].look} size={48} mood={mood(0)} /></span>
      <span className={ON_THE_LAKE} style={{ left: winner === 1 ? 118 : 126, top: 30 }}><OtterAvatar look={players[1].look} size={48} mood={mood(1)} /></span>
    </div>
  );
}

const LEVEL: Readonly<Record<CoopRating, number>> = { ebb: 54, flow: 42, 'high-tide': 27, 'spring-tide': 12 };
/** One wave line against a marker post, at one of four heights. */
export function TidePicture({ rating, size = 64 }: { rating: CoopRating; size?: number }) {
  const y = LEVEL[rating];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="block flex-none overflow-hidden rounded-2xl bg-surface-2">
      <path d="M32 6v58" strokeWidth="7" className="stroke-shell-soft" />
      {Object.values(LEVEL).map((at) => <path key={at} d={`M27 ${at}h10`} strokeWidth="2.5" className="stroke-line-strong" />)}
      <g className="rt-tide">
        <path d={`M-8 ${y}q6-6 12 0t12 0 12 0 12 0 12 0 12 0 12 0V90H-8z`} className="fill-primary opacity-60" />
        <path d={`M-8 ${y}q6-6 12 0t12 0 12 0 12 0 12 0 12 0 12 0`} fill="none" strokeWidth="2.5" className="stroke-primary" />
      </g>
    </svg>
  );
}
