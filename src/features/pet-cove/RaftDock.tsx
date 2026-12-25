// The evening paw dock at the foot of the scene (spec 3.6). The kit's pad does the holding and the saving.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx, toast } from '@/core/ui';
import { PawHold, raftUp, useWhereabouts } from '@/kits/pet-cove-kit';
import type { RaftUpResult } from '@/kits/pet-cove-kit';
import { useCove } from './state';
import { S } from './strings';

const LINK = 'min-h-11 rounded-control px-4 text-sm font-bold text-ink-2 underline decoration-line-strong underline-offset-4 disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-tone';

export function RaftDock({ onRafted, onNotYet }: { onRafted(r: RaftUpResult, tapped: boolean): void; onNotYet(): void }): ReactNode {
  const { partner, partnerName, clock } = useCove();
  const theirs = useWhereabouts(partner?.id ?? '');
  const reduced = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const away = !partner || (theirs.state === 'voyage' && theirs.until > clock.at);
  const tap = async (): Promise<void> => {
    setBusy(true);
    try {
      onRafted(await raftUp(), true);
    } catch (error) {
      console.warn('[pet-cove] the paw hold did not go through', error);
      toast(S.holdFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label={S.raftUpNow} data-dock="open" className={cx('relative z-10 mx-4 -mt-10 mb-8 rounded-card bg-surface px-4 pt-4 pb-1 text-center shadow-pop', !reduced && 'pc-rise')}>
      <p className="m-0 mb-2 font-display text-lg leading-snug text-ink">{away ? S.dockAnchor : S.dockHold(partnerName)}</p>
      <PawHold holdMs={2500} onComplete={(r) => onRafted(r, false)} disabled={busy} />
      <div className="flex justify-center gap-2">
        <button type="button" className={LINK} disabled={busy} onClick={() => void tap()}>{S.tapInstead}</button>
        <button type="button" className={LINK} disabled={busy} onClick={onNotYet}>{S.notYet}</button>
      </div>
    </section>
  );
}

/** What the dock folds into after "Not yet". */
export function PawButton({ onOpen }: { onOpen(): void }): ReactNode {
  return (
    <button type="button" aria-label={S.dockOpen} onClick={onOpen} data-dock="collapsed"
      className="grid size-12 place-items-center rounded-full bg-surface text-xl shadow-pop transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-white">
      <span aria-hidden="true">🐾</span>
    </button>
  );
}

