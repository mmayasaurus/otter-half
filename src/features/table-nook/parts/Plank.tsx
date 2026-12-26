// The table itself: a plank the sea brought in, with otters leaning on it. Mine always; both when my partner is at any
// table game right now. Which game that is stays between them and the game.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useToday } from '@/core/services';
import { OtterAvatar } from '@/core/ui';
import { COPY, PLANK_LINES, fill, pickFor } from '../content/copy';
import { useHub } from '../data/useHub';

export function Plank({ together }: { together: boolean }) {
  const { me, partner } = useHub();
  const still = useReducedMotion();
  const today = useToday();
  const both = together && partner !== null;
  return (
    <div className="relative pt-1" data-plank={both ? 'both' : 'one'}>
      <div className="flex items-end gap-3 px-5">
        <div className="relative z-0 -mb-3 flex shrink-0 items-end">
          <OtterAvatar look={me.otter} size={68} mood={both ? 'happy' : 'calm'} />
          {both && (
            <motion.span initial={still ? { opacity: 0 } : { opacity: 0, x: 26, rotate: 8 }} animate={{ opacity: 1, x: 0, rotate: 0 }} transition={{ duration: 0.35 }} className="-ml-3 inline-flex">
              <OtterAvatar look={partner.otter} size={68} mood="happy" />
            </motion.span>
          )}
        </div>
        <p className="min-w-0 flex-1 pb-5 font-display text-lg leading-snug text-balance">
          {both ? fill(COPY.together, { name: partner.name }) : pickFor(PLANK_LINES, today)}
        </p>
      </div>
      <svg viewBox="0 0 360 44" className="relative z-10 block h-auto w-full" aria-hidden="true">
        <path d="M6 15C44 7 96 12 150 9c62-4 124-3 196 4 7 5 8 15 3 23-52 6-108 2-170 5-58 3-116 4-168-3-8-6-9-16-5-23Z" className="fill-shell-soft stroke-shell" strokeWidth="2" strokeLinejoin="round" />
        <g className="stroke-shell" fill="none" strokeWidth="1.5" strokeLinecap="round" opacity="0.6">
          <path d="M22 20c40-5 66 1 88-1M150 17c52-5 76 2 112-2M282 19c22-2 36 0 54 1M18 32c52 4 70-2 116 1M168 34c44 0 72-5 104-2" />
          <ellipse cx="128" cy="25" rx="13" ry="5.5" />
          <ellipse cx="128" cy="25" rx="6.5" ry="2.4" />
          <ellipse cx="262" cy="26" rx="9" ry="4" />
          <ellipse cx="262" cy="26" rx="4" ry="1.4" />
        </g>
        <g fill="none" strokeLinecap="round">
          <path d="M318 8c-6 9-6 22 0 33M326 8c6 10 6 21 0 33" className="stroke-shell" strokeWidth="6.5" />
          <path d="M318 8c-6 9-6 22 0 33M326 8c6 10 6 21 0 33" className="stroke-surface" strokeWidth="3" strokeDasharray="2.5 4" />
        </g>
      </svg>
    </div>
  );
}
