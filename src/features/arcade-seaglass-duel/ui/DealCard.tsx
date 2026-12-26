// The first visit to a board: six glass tokens fan out and settle three and three (spec 3.3 and 8).
import { useEffect } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { Button } from '@/core/ui';
import { deal, glassNames } from '../content';
import type { Colours, SeatNo } from '../rules/duel';
import { RimChip } from './parts';

const STEP_S = 0.12;

export function DealCard({ colours, mySeat, opponent, colors, calm, onDone }: {
  colours: Colours; mySeat: SeatNo; opponent: string; colors: [string, string]; calm: boolean; onDone: () => void;
}) {
  const theirSeat: SeatNo = mySeat === 0 ? 1 : 0;
  useEffect(() => {
    if (calm) return;
    for (let i = 0; i < 6; i++) sfx.play('pop', { delay: 0.25 + i * STEP_S, volume: 0.5, pitch: 1 + i * 0.06 });
  }, [calm]);
  const rows = [
    { seat: mySeat, owner: 'mine' as const, title: deal.mine, rim: deal.solid },
    { seat: theirSeat, owner: 'theirs' as const, title: deal.theirs(opponent), rim: deal.dashed },
  ];
  return (
    <div className="absolute inset-0 z-20 grid place-items-center rounded-card bg-bg/70 p-3" data-testid="tot-deal">
      <motion.div
        role="group" aria-labelledby="tot-deal-title" className="flex w-full max-w-xs flex-col gap-3 rounded-card bg-surface p-4 text-ink shadow-card"
        initial={calm ? { opacity: 0 } : { scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.2 }}
      >
        <h2 id="tot-deal-title" className="text-center font-display text-xl font-semibold">{deal.title}</h2>
        {rows.map((row, r) => (
          <div key={row.owner} className="flex items-center gap-3">
            <span className="flex flex-none gap-1" aria-hidden="true">
              {colours[row.seat].map((glass, i) => (
                <motion.span
                  key={glass}
                  initial={calm ? { opacity: 0 } : { x: 90 - i * 42, y: r === 0 ? 30 : -30, scale: 0.2, rotate: (i - 1) * 40, opacity: 0 }}
                  animate={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }}
                  transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 20, delay: 0.25 + (r * 3 + i) * STEP_S }}
                >
                  <RimChip glass={glass} owner={row.owner} color={colors[row.seat]} size={28} />
                </motion.span>
              ))}
            </span>
            <p className="min-w-0 text-sm leading-tight">
              <span className="font-bold">{row.title}</span> <span className="text-ink-2">({row.rim})</span>
              <span className="block text-ink-2">{glassNames(colours[row.seat])}</span>
            </p>
          </div>
        ))}
        <p className="text-balance text-center text-ink-2">{deal.rule}</p>
        <Button block autoFocus onClick={onDone}>{deal.go}</Button>
      </motion.div>
    </div>
  );
}
