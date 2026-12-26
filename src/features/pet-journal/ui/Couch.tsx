// My otter among the reeds of this month (spec 3.1). The reeds are mine to see; this is never drawn for a partner.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { cx } from '@/core/ui';
import { Otter, playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterFace } from '@/kits/pet-otter-kit';
import type { PageKind } from '../types';
import { ReedBed } from './ReedBed';

function Dragonfly(): ReactNode {
  const reduced = useReducedMotion();
  const [flight, setFlight] = useState(0);
  useEffect(() => {
    if (reduced) return undefined;
    const wait = flight ? 30_000 + Math.random() * 30_000 : 9_000 + Math.random() * 12_000;
    const t = setTimeout(() => setFlight((n) => n + 1), wait);
    return () => clearTimeout(t);
  }, [flight, reduced]);
  if (!flight || reduced) return null;
  return (
    <svg key={flight} width={34} height={22} viewBox="0 0 34 22" className="rn-dragonfly pointer-events-none absolute left-0 top-5" aria-hidden="true" focusable="false">
      <g className="rn-wing" fill="var(--oh-surface)" stroke="var(--oh-cove)" strokeWidth={1} opacity={0.9}><ellipse cx={17} cy={5} rx={3} ry={5} transform="rotate(-24 17 5)" /><ellipse cx={22} cy={5} rx={3} ry={5} transform="rotate(16 22 5)" /></g>
      <path d="M4 12h20" stroke="var(--oh-cove)" strokeWidth={2.6} strokeLinecap="round" /><circle cx={26} cy={12} r={3} fill="var(--oh-cove)" />
    </svg>
  );
}

export function Couch({ pages, face = 'thoughtful', size = 132, fresh, pressing, children }: {
  pages: readonly { id: string; kind: PageKind }[]; face?: OtterFace; size?: number; fresh?: string;
  /** a sheet of paper folds and slides into the reeds */
  pressing?: boolean; children?: ReactNode;
}): ReactNode {
  const me = useMe();
  return (
    <div className="relative overflow-hidden rounded-card bg-cove-soft" data-testid="couch">
      <div className="absolute inset-x-0 bottom-5"><ReedBed pages={pages} fresh={fresh} bank={false} /></div>
      <Dragonfly />
      {pressing && (
        <span aria-hidden="true" className="rn-press absolute left-[14%] top-4 grid h-20 w-16 content-center gap-2 rounded-lg border border-line bg-surface px-2.5 shadow-card">
          <span className="h-0.5 rounded-pill bg-line-strong" /><span className="h-0.5 rounded-pill bg-line-strong" /><span className="h-0.5 w-2/3 rounded-pill bg-line-strong" />
        </span>
      )}
      <div className={cx('relative flex translate-y-2 justify-center pt-4', children ? 'pb-1' : 'pb-2')}>
        <Otter memberId={me.id} pose="write" face={face} size={size} animate label="Your otter, among the reeds" onTap={() => playOtterCall('hum', { memberId: me.id })} />
      </div>
      <svg viewBox="0 0 360 34" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full" aria-hidden="true" focusable="false">
        <path d="M0 12Q45 2 90 10T180 9T270 11T360 8V34H0Z" fill="color-mix(in oklab, var(--oh-cove) 34%, var(--oh-cove-soft))" />
        <path d="M0 22Q45 14 90 21T180 20T270 22T360 19V34H0Z" fill="color-mix(in oklab, var(--oh-cove) 58%, var(--oh-cove-soft))" />
      </svg>
      {children}
    </div>
  );
}
