// The tideline under the header, and the shell that says whose turn it is to win a split.
import type { JSX } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { placeName } from '../strings';

export function Tideline({ done }: { done: number }): JSX.Element {
  return (
    <div role="img" aria-label={placeName(done)} data-tideline="" className="h-[3px] overflow-hidden rounded-pill bg-line">
      <div className="h-full rounded-pill bg-tone transition-[width] duration-700 ease-glide" style={{ width: `${Math.max(3, done * 100)}%` }} />
    </div>
  );
}

function ShellToken(): JSX.Element {
  return (
    <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true" className="text-shell">
      <path d="M14 4C6 4 2 11 3 17l8 6h6l8-6C26 11 22 4 14 4z" className="fill-shell-soft" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 5v17M9 6.5L12 22M19 6.5L16 22M5 11l5 10M23 11l-5 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Two otters and one shell. It rests beside whoever the tide is with, and bobs across once it has been used. */
export function TideToken({ me, other, mine, text }: { me: Who; other: Who; mine: boolean; text: string }): JSX.Element {
  const still = useReducedMotion();
  return (
    <div data-tide={mine ? 'mine' : 'theirs'} className="flex items-center gap-3 rounded-control bg-surface-2 px-3 py-2">
      <span aria-hidden="true" className="flex flex-none items-center gap-1">
        <PartnerOtter who={me} size={28} silent />
        <span className={`flex w-[52px] items-center ${mine ? 'justify-start' : 'justify-end'}`}>
          <motion.span layout={!still} transition={{ duration: 0.8, ease: 'easeInOut' }} className="inline-flex">
            <span className="pt-bob inline-flex"><ShellToken /></span>
          </motion.span>
        </span>
        <PartnerOtter who={other} size={28} silent />
      </span>
      <span className="min-w-0 text-[0.875rem] font-bold leading-snug text-ink-2 [overflow-wrap:anywhere]">{text}</span>
    </div>
  );
}
