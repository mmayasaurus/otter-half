// A coupon as a paper ticket: the same drawing in the composer, the reveal and the Kept drawer.
import type { ReactNode } from 'react';
import { Ticket as TicketIcon } from 'lucide-react';
import { cx } from '@/core/ui';
import { S } from '../content/strings';

export function Ticket({ children, small, stamp, className }: { children: ReactNode; small?: string; stamp?: string; className?: string }): ReactNode {
  return (
    <div className={cx('pk-ticket relative flex w-full bg-shell-soft text-left text-ink', className)}>
      <div className="flex w-14 shrink-0 items-center justify-center text-shell" aria-hidden="true"><TicketIcon size={24} /></div>
      <div className="pk-perf min-w-0 flex-1 py-4 pr-6 pl-4">
        <p className="text-sm font-bold text-ink-2">{S.slip.couponLabel}</p>
        {children}
        {small && <p className="mt-2 text-sm text-ink-2">{small}</p>}
        {stamp && <p className="pk-stamp mt-2 inline-block -rotate-6 rounded-control border-2 border-good px-2 py-0.5 text-sm font-bold text-good">{stamp}</p>}
      </div>
    </div>
  );
}
