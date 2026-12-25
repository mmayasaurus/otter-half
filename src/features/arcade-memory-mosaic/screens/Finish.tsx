// What rises from the bottom edge when the last piece is in (spec 3.4). The picture stays in view above it.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, OtterAvatar, formatDuration } from '@/core/ui';
import { useCoopRecord } from '@/kits/arcade-kit';
import { headlineFor } from '../content';
import { countOf, useNote } from '../data';
import type { Puzzle, Seats } from '../data';
import { FEATURE } from '../types';
import { Parcel } from '../ui/Parcel';

export function Finish({ puzzle, seats, tally, elapsedMs }: { puzzle: Puzzle; seats: Seats; tally: readonly [number, number]; elapsedMs?: number }) {
  const nav = useNav();
  const calm = useReducedMotion();
  const { gift, by } = puzzle.data;
  const n = countOf(puzzle.data);
  const note = useNote(puzzle.id);
  const record = useCoopRecord(FEATURE, `time-${n}`);
  const both = tally[0] > 0 && tally[1] > 0;
  const { partner } = seats;
  return (
    <motion.section
      className="relative max-h-[62%] flex-none overflow-y-auto border-t border-line bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-center shadow-pop"
      initial={calm ? { opacity: 0 } : { y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={calm ? { duration: 0.2 } : { type: 'spring', stiffness: 240, damping: 24 }}
      data-testid="mosaic-finish" aria-live="polite"
    >
      <div className="flex items-end justify-center" aria-hidden="true">
        <motion.span initial={calm ? false : { y: 60, rotate: -14 }} animate={{ y: 0, rotate: -4 }} transition={{ type: 'spring', stiffness: 180, damping: 14, delay: 0.1 }}>
          <OtterAvatar look={seats.me.otter} size={76} mood="happy" />
        </motion.span>
        {partner && (
          <>
            <svg viewBox="0 0 60 34" width="44" height="26" className="-mx-3 mb-3 flex-none">
              <path d="M2 8 C14 8 20 12 28 20" stroke={seats.me.otter.fur} strokeWidth="13" strokeLinecap="round" fill="none" />
              <path d="M58 8 C46 8 40 12 32 20" stroke={partner.otter.fur} strokeWidth="13" strokeLinecap="round" fill="none" />
              <path d="M30 13 c-3 -6 -11 -2 -8 4 c2 4 8 8 8 8 s6 -4 8 -8 c3 -6 -5 -10 -8 -4z" fill="var(--oh-accent)" stroke="var(--oh-surface)" strokeWidth="2" />
            </svg>
            <motion.span initial={calm ? false : { y: 60, rotate: 14 }} animate={{ y: 0, rotate: 4 }} transition={{ type: 'spring', stiffness: 180, damping: 14, delay: 0.18 }}>
              <OtterAvatar look={partner.otter} size={76} mood="happy" />
            </motion.span>
          </>
        )}
      </div>
      <h2 className="mt-1 text-balance font-display text-2xl leading-tight" data-testid="mosaic-headline">{headlineFor(puzzle.id, both || !!gift, partner?.name)}</h2>
      <p className="mt-1 text-ink-2 tabular-nums">
        {seats.me.name} {tally[seats.mySeat]}{partner && ` · ${partner.name} ${tally[seats.theirSeat]}`}
      </p>
      {elapsedMs !== undefined && (
        <p className="mt-1 flex flex-wrap items-center justify-center gap-2 tabular-nums">
          <span>{formatDuration(elapsedMs, 'clock')} on the table</span>
          {record === elapsedMs && elapsedMs > 0 && <Badge tone="shell" variant="solid">New joint record for {n} pieces</Badge>}
        </p>
      )}
      {gift && note && (
        <div className="relative mt-3">
          <motion.div initial={calm ? { opacity: 0 } : { scaleY: 0.05, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ delay: calm ? 0 : 0.7, duration: 0.35 }} style={{ transformOrigin: 'top' }}>
            <Card variant="inset" className="text-left" data-testid="mosaic-note">
              <p className="text-sm font-bold text-ink-2">From {by === seats.mySeat ? seats.me.name : partner?.name}</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
            </Card>
          </motion.div>
          {!calm && (
            <motion.div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-card" aria-hidden="true"
              initial={{ y: 0, rotate: 0, opacity: 1 }} animate={{ y: -70, rotate: -16, opacity: 0 }} transition={{ delay: 0.45, duration: 0.5, ease: 'easeIn' }}
            >
              <Parcel wrap={gift.wrap} />
            </motion.div>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2">
        <Button block onClick={() => nav.go(`/gallery/${puzzle.id}`, { replace: true })}>Hang it in the gallery</Button>
        <Button block variant="ghost" onClick={() => nav.go('/new', { replace: true })}>Start another</Button>
      </div>
    </motion.section>
  );
}
