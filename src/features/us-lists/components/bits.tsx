// Small shared marks: who added it, flags, counts, the offline line. Colour is never the only signal.
import type { ReactNode } from 'react';
import { motion, useIsPresent } from 'motion/react';
import { WifiOff } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { OtterAvatar, cx } from '@/core/ui';
import { COPY } from '../content/copy';
import { useListsApp } from '../hooks';
import { qtyLabel } from '../logic/itemState';
import type { ItemView } from '../logic/itemState';
import type { MemberId } from '../types';

export function useName(): (id: MemberId | null | undefined) => string {
  const { me, partner } = useListsApp();
  return (id) => (id === me.id ? 'you' : partner?.name ?? 'your partner');
}

/** A paw print in the member's colour, with their initial inside. */
export function Paw({ id, stamp = false, size = 24 }: { id: MemberId; stamp?: boolean; size?: number }) {
  const { me, partner } = useListsApp();
  const reduced = useReducedMotion();
  const member = id === me.id ? me : partner?.id === id ? partner : null;
  if (!member) return null;
  return (
    <motion.span
      aria-hidden="true"
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      initial={stamp && !reduced ? { scale: 2.1, rotate: -24, opacity: 0 } : false}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 17 }}
    >
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-full" fill={`color-mix(in oklab, ${member.color} 42%, var(--oh-surface))`} stroke={member.color} strokeWidth="1.2">
        <ellipse cx="4.6" cy="9.2" rx="2.3" ry="3" transform="rotate(-24 4.6 9.2)" />
        <ellipse cx="9.5" cy="4.9" rx="2.3" ry="3.1" transform="rotate(-6 9.5 4.9)" />
        <ellipse cx="15" cy="5" rx="2.3" ry="3.1" transform="rotate(8 15 5)" />
        <ellipse cx="19.5" cy="9.5" rx="2.3" ry="3" transform="rotate(26 19.5 9.5)" />
        <path d="M12 9.400c4.2 0 7.6 4 7.6 7.7 0 2.9-2.3 4.5-4.3 4.2-1.5-.2-2-.7-3.3-.7s-1.8.5-3.3.7c-2 .3-4.3-1.3-4.3-4.200C4.4 13.4 7.8 9.4 12 9.400Z" />
      </svg>
      <span className="relative translate-y-[22%] text-[0.625rem] leading-none font-extrabold text-ink">{member.name.trim().charAt(0).toUpperCase() || '?'}</span>
    </motion.span>
  );
}

export function PawDots({ ids, stamp = false }: { ids: readonly MemberId[]; stamp?: boolean }) {
  return <span className="inline-flex shrink-0 -space-x-1">{ids.map((id) => <Paw key={id} id={id} stamp={stamp} />)}</span>;
}

export function QtyChip({ view, className }: { view: ItemView; className?: string }) {
  const label = qtyLabel(view);
  if (!label) return null;
  return (
    <motion.span
      key={label}
      initial={{ scale: 1.25 }}
      animate={{ scale: 1 }}
      className={cx('nums ml-1.5 inline-block rounded-pill bg-surface-2 px-2 py-0.5 align-middle text-xs font-extrabold text-ink-2', className)}
    >
      {label}
    </motion.span>
  );
}

/** The otter holding on to a row somebody has claimed. */
export function Holder({ id, size = 26 }: { id: MemberId; size?: number }) {
  const { me, partner } = useListsApp();
  const reduced = useReducedMotion();
  const holding = useIsPresent(); // still waving on its way out, it no longer has anything
  const member = id === me.id ? me : partner?.id === id ? partner : null;
  if (!member) return null;
  return (
    <motion.span
      className="inline-flex shrink-0"
      aria-hidden={holding ? undefined : true}
      initial={reduced ? false : { scale: 0.3, y: 10, rotate: -14 }}
      animate={{ scale: 1, y: 0, rotate: 0 }}
      // Letting go: a little wave, then off the edge of the row.
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { rotate: [0, 18, -14, 16, 0], x: [0, 0, 0, 4, 30], opacity: [1, 1, 1, 1, 0], transition: { duration: 0.6 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 15 }}
    >
      <OtterAvatar look={member.otter} size={size} mood="love" animated={false} title={id === me.id ? 'You have this one' : `${member.name} has this one`} />
    </motion.span>
  );
}

export function OfflineLine() {
  const { online } = useConnection();
  if (online) return null;
  return (
    <p role="status" className="flex items-center gap-2 px-1 pb-3 text-sm font-bold text-ink-2">
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      {COPY.offline}
    </p>
  );
}

/** A quiet heading over a block of rows. */
export function BlockHead({ emoji, children, count, action, id }: { emoji?: string; children: ReactNode; count?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="flex min-h-11 items-center gap-2 px-1 pt-2">
      <h2 id={id} className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-extrabold text-ink-2">
        {emoji && <span aria-hidden="true">{emoji}</span>}
        <span className="truncate">{children}</span>
        {count != null && <span className="nums shrink-0 font-bold text-ink-2">· {count}</span>}
      </h2>
      {action}
    </div>
  );
}
