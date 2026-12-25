// The five small reactions (spec 4.13, 8).
import { motion } from 'motion/react';
import { useState } from 'react';
import { cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { REACTION_IDS } from '../logic/feed';
import { t } from '../strings';
import type { ReactionId } from '../types';
import { ReactionArt } from './art';

export interface ReactionBarProps {
  /** My reaction right now, or null. */
  value: ReactionId | null;
  /** The new reaction; null when the lit one was tapped. */
  onPick(r: ReactionId | null): void;
}

function Droplets() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return (
          <motion.span
            key={i} className="absolute size-[3px] rounded-full bg-cove"
            initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(angle) * 20, y: Math.sin(angle) * 20, opacity: 0 }}
            transition={{ duration: 0.42, ease: 'easeOut' }}
          />
        );
      })}
    </span>
  );
}

export function ReactionBar({ value, onPick }: ReactionBarProps) {
  const still = useReducedMotion();
  const [popped, setPopped] = useState<ReactionId | null>(null);
  return (
    <div role="group" aria-label={t('wake.reactions')} className="flex w-fit items-center rounded-pill border border-line bg-surface p-0.5 shadow-card">
      {REACTION_IDS.map((id) => {
        const lit = value === id;
        return (
          <button
            key={id} type="button" aria-pressed={lit} aria-label={t(`react.${id}`)}
            className={cx('relative flex size-11 items-center justify-center rounded-pill', lit && 'bg-surface-2 ring-2 ring-line-strong')}
            onClick={() => {
              setPopped(lit ? null : id);
              onPick(lit ? null : id);
            }}
          >
            <motion.span
              key={lit ? 'lit' : 'dim'} className="inline-flex" initial={false}
              animate={popped === id && !still ? { scale: [0.6, 1.15, 1] } : { scale: 1 }} transition={{ duration: 0.26 }}
            >
              <ReactionArt id={id} size={26} />
            </motion.span>
            {popped === id && lit && !still && <Droplets />}
          </button>
        );
      })}
    </div>
  );
}
