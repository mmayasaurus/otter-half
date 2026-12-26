// Canvas Kit — what a blank page says: an invitation, a squiggle in the ink that is picked, and when the clock starts.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { COPY } from './constants';
import { inksFor, lineWidthOf, makeFrame } from './render';
import type { PaperMode } from './render';
import type { DrawTool } from './types';

/** the squiggle is drawn as it would look on a page of this many units */
const SAMPLE = makeFrame({ x: 0, y: 0, width: 340 }, 1, 'light');

export function PadHint({ paper, tool, timed }: { paper: PaperMode; tool: DrawTool; timed: boolean }) {
  const inks = inksFor(paper);
  const still = useReducedMotion();
  return (
    <span
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center"
      style={{ color: inks[0] }}
    >
      <span aria-hidden="true" className="font-display text-[min(1.5rem,14cqw)] leading-tight opacity-50">{COPY.hint}</span>
      <svg viewBox="0 0 128 26" aria-hidden="true" className="w-[min(8rem,38cqw)] shrink-0 overflow-visible">
        <motion.path
          key={`${tool.color}-${tool.width}`}
          d="M6 15c10-13 17-12 20-3s9 10 15 0 12-10 16 0 10 9 16 0 12-9 16 0 13 9 33-5"
          fill="none" stroke={inks[tool.color]} strokeWidth={lineWidthOf(tool.width, false, SAMPLE)} strokeLinecap="round"
          initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}
        />
      </svg>
      {timed && <span className="text-[min(0.875rem,8cqw)] leading-snug font-bold text-balance opacity-80">{COPY.clockIdle}</span>}
    </span>
  );
}
