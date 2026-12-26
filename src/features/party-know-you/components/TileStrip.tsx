// One tile per guess (About Us: per question), lit as the round is revealed. No total, no order of merit.
import type { JSX } from 'react';
import { Dot, Shell, Sprout } from 'lucide-react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';

export type TileState = 'waiting' | 'insync' | 'discovery' | 'shared';
const LOOK: Record<TileState, { label: string; className: string }> = {
  waiting: { label: 'Still in its bubble', className: 'border-2 border-dashed border-line-strong text-ink-3' },
  insync: { label: 'In sync', className: 'bg-accent-soft text-ink ring-2 ring-accent' },
  discovery: { label: 'New discovery', className: 'bg-pearl-soft text-ink ring-2 ring-pearl' },
  shared: { label: 'Now you know', className: 'bg-surface-2 text-ink ring-2 ring-line-strong' },
};

export function TileStrip({ tiles, chip }: { tiles: TileState[]; chip?: { key: string; text: string } | null }): JSX.Element {
  const still = useReducedMotion();
  return (
    <div className="relative">
      <ul aria-label="What has popped so far" className="mx-auto flex flex-wrap items-center justify-center gap-[5px]" data-tiles=""
        // Ten tiles fit one row at 360 px; a longer round takes two even rows.
        style={tiles.length > 10 ? { maxWidth: Math.ceil(tiles.length / 2) * 33 } : undefined}>
        {tiles.map((t, i) => (
          <li key={i} data-tile={t}>
            <motion.span role="img" aria-label={LOOK[t].label} className={cx('flex h-7 w-7 items-center justify-center rounded-[0.625rem]', LOOK[t].className)}
              initial={false} animate={still || t === 'waiting' ? {} : { scale: [0.6, 1.25, 1] }} transition={{ duration: 0.45 }}>
              {t === 'insync' ? <Shell size={17} strokeWidth={2.4} aria-hidden="true" /> : null}
              {t === 'discovery' ? <Sprout size={17} strokeWidth={2.4} aria-hidden="true" /> : null}
              {t === 'shared' ? <Dot size={22} strokeWidth={4} aria-hidden="true" /> : null}
            </motion.span>
          </li>
        ))}
      </ul>
      {chip && !still ? (
        <motion.span key={chip.key} aria-hidden="true" initial={{ opacity: 0, x: 60, y: 210, scale: 0.8 }}
          animate={{ opacity: [0, 1, 1, 0], x: [60, 78, 34, 0], y: [210, 130, 40, 4], scale: [0.8, 1.1, 1, 0.7] }} transition={{ duration: 1.3, times: [0, 0.25, 0.8, 1] }}
          className="pointer-events-none absolute left-1/2 top-0 z-10 -ml-14 w-28 rounded-pill bg-primary px-3 py-1.5 text-center text-[0.875rem] font-extrabold text-primary-ink shadow-pop">
          {chip.text}
        </motion.span>
      ) : null}
    </div>
  );
}
