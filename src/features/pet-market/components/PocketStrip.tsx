// Parcels waiting for me. The kit's tray stays mounted while empty, because it also holds the unwrapping.
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { PocketTray, usePocket } from '@/kits/pet-goods-kit';
import { COPY } from '../content/copy';
import './market.css';

export function PocketStrip(): ReactNode {
  const waiting = usePocket().length > 0;
  const reduced = useReducedMotion();
  return (
    <div data-testid={waiting ? 'pocket' : undefined} className={waiting ? 'flex flex-col items-center gap-2 rounded-card bg-surface p-4 shadow-card' : 'contents'}>
      {waiting && <p className="font-display text-lg text-ink">{COPY.stall.pocket}</p>}
      <PocketTray className={cx(waiting && !reduced && 'tm-wobble')} />
    </div>
  );
}
