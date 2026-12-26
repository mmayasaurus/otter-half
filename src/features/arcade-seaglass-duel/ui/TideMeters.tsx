// Two tides rising toward the target: mine first, then theirs (spec 3.3 and 8).
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { floatText, sfx } from '@/core/fx';
import { Avatar, OtterAvatar, cx } from '@/core/ui';
import type { MatchPlayer } from '@/core/match';
import { spoken } from '../content';
import { HEAD_START, TARGET } from '../rules/constants';
import type { Colours, Pair, SeatNo } from '../rules/duel';
import { RimChip, useCountUp } from './parts';

const TICKS = [20, 40];
const HEAD_START_TAG_UNTIL = 10;
const NEAR = 10;

export interface Bump { id: number; gain: Pair }

interface RowProps {
  seat: SeatNo; player: MatchPlayer; mine: boolean; name: string; colours: readonly number[]; color: string; value: number;
  bump: Bump | null; calm: boolean; won: boolean; tied: boolean; cheer: number; ended: boolean;
}

const share = (n: number): number => Math.min(100, (n / TARGET) * 100);

function Crest({ color, bob, calm }: { color: string; bob: number; calm: boolean }) {
  return (
    <motion.svg
      key={bob} viewBox="0 0 24 10" className="absolute -top-[5px] right-0 h-2.5 w-6" aria-hidden="true"
      animate={calm || bob === 0 ? undefined : { y: [0, -3, 1, -2, 0], x: [0, 1, -1, 0] }} transition={{ duration: 0.6 }}
    >
      <path d="M0 10 C6 10 8 1 15 1 C21 1 24 5 21 8 C19 5 16 6 16 10 Z" fill={color} />
    </motion.svg>
  );
}

function Row({ seat, player, mine, name, colours, color, value, bump, calm, won, tied, cheer, ended }: RowProps) {
  const row = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const shown = useCountUp(value, calm, () => sfx.play('tick', { volume: 0.25 }));
  const left = TARGET - value;
  const near = !ended && left > 0 && left <= NEAR;
  const gain = bump?.gain[seat] ?? 0;
  useEffect(() => {
    if (gain > 0) floatText(`+${gain}`, count.current, { color: 'var(--oh-ink)' });
    // One float per swap, even when two swaps gain the same.
  }, [bump?.id, gain]);
  const label = mine ? spoken.mine(value, colours) : spoken.theirs(name, value, colours);
  const tag = HEAD_START > 0 && seat === 1 && value < HEAD_START_TAG_UNTIL;

  return (
    <motion.div
      ref={row} className="flex items-center gap-2" data-testid={mine ? 'tot-mine' : 'tot-theirs'}
      animate={won && !calm ? { x: [0, 5, -4, 2, 0] } : { x: 0 }} transition={{ duration: 0.5 }}
    >
      <motion.span
        key={cheer} className="flex-none"
        animate={calm || (cheer === 0 && !won && !tied) ? undefined : { y: [0, -8, 0, -4, 0], rotate: [0, -8, 6, 0, 0] }} transition={{ duration: 0.6 }}
      >
        {player.member ? <Avatar member={player.member} size={32} decorative mood={cheer > 0 || won ? 'excited' : 'happy'} />
          : <span className="block rounded-full border-2 border-line-strong"><OtterAvatar look={player.look} size={28} mood={won ? 'excited' : 'happy'} /></span>}
      </motion.span>
      <span className="flex flex-none -space-x-px" aria-hidden="true">
        {colours.map((glass) => <RimChip key={glass} glass={glass} owner={mine ? 'mine' : 'theirs'} color={color} size={18} />)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex h-4 items-center justify-between gap-1 text-xs font-bold leading-none text-ink-2" aria-hidden="true">
          <span className="truncate">{mine ? 'You' : name.charAt(0).toUpperCase() + name.slice(1)}</span>
          {near && <span className="flex-none text-ink">{left} to go</span>}
        </span>
        <span
          role="progressbar" aria-label={label} aria-valuenow={Math.min(value, TARGET)} aria-valuemin={0} aria-valuemax={TARGET} aria-valuetext={`${value} of ${TARGET} pieces`}
          className="relative mt-0.5 block h-4"
        >
          <span className={cx('absolute inset-0 overflow-hidden rounded-pill border border-line-strong bg-surface-2', near && 'ring-2 ring-shell')}>
            {TICKS.map((n) => (
              <motion.span
                key={`${n}-${value >= n}`} className={cx('absolute inset-y-0 w-0.5', value >= n ? 'bg-shell' : 'bg-line-strong')} style={{ left: `${share(n)}%` }}
                initial={false} animate={bump && !calm && value >= n && value - gain < n ? { scaleX: [1, 6, 1], opacity: [1, 0.9, 1] } : undefined} transition={{ duration: 0.5 }}
              />
            ))}
            {HEAD_START > 0 && seat === 1 && <span className="absolute inset-y-0 left-0 opacity-50" style={{ width: `${share(HEAD_START)}%`, background: color }} />}
          </span>
          <motion.span
            className="absolute inset-y-0 left-0 min-w-1 rounded-pill"
            style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${color} 72%, white) 0 30%, ${color} 30%)` }}
            initial={false}
            animate={{ width: `${share(value)}%`, scaleY: (won || tied) && !calm ? [1, 1.35, 0.9, 1.1, 1] : 1 }}
            transition={calm ? { duration: 0 } : { duration: won || tied ? 0.7 : 0.4, ease: 'easeOut' }}
          >
            {value > 3 && <Crest color={color} bob={bump?.id ?? 0} calm={calm} />}
          </motion.span>
          {tag && (
            <span className="absolute top-1/2 -translate-y-1/2 rounded-pill bg-surface px-1.5 text-xs font-bold leading-4 text-ink-2" style={{ left: `calc(${share(value)}% + 6px)` }} aria-hidden="true">
              +{HEAD_START} start
            </span>
          )}
        </span>
      </span>
      <span ref={count} className="w-9 flex-none text-right font-display text-2xl font-semibold leading-none nums" aria-hidden="true" data-testid={mine ? 'tot-count-mine' : 'tot-count-theirs'}>
        {shown}
      </span>
    </motion.div>
  );
}

export function TideMeters({ players, mySeat, nameOf, colours, colors, meters, bump, calm, ended, winner, cheer }: {
  players: [MatchPlayer, MatchPlayer];
  /** The seat drawn first, as "mine". */
  mySeat: SeatNo;
  nameOf: (seat: SeatNo) => string;
  colours: Colours;
  /** Rim and water colour by seat. */
  colors: [string, string];
  meters: Pair;
  bump: Bump | null;
  calm: boolean;
  /** The match is over and the last swap has settled. */
  ended: boolean;
  /** Set once the finish has played on this screen. */
  winner: SeatNo | 'draw' | null;
  /** Goes up by one each time the other side sends me a gift: my otter hops. */
  cheer: number;
}) {
  const order: SeatNo[] = mySeat === 0 ? [0, 1] : [1, 0];
  return (
    <div className="flex flex-col gap-2" data-testid="tot-meters">
      {order.map((seat) => (
        <Row
          key={seat} seat={seat} player={players[seat]} mine={seat === mySeat} name={nameOf(seat)} colours={colours[seat]} color={colors[seat]}
          value={meters[seat]} bump={bump} calm={calm} won={winner === seat} tied={winner === 'draw'} ended={ended} cheer={seat === mySeat ? cheer : 0}
        />
      ))}
    </div>
  );
}
