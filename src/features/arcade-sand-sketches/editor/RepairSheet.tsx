import { useEffect, useMemo, useState } from 'react';
import { Button, Sheet, Spinner, Stack } from '@/core/ui';
import { COPY } from '../content/copy';
import { inksToMask } from '../data/store';
import { GIFT_SIZE } from '../logic/constants';
import type { Given } from '../logic/solver';
import { applyFlip, orderRepairs, suggestRepairsSliced, type Repairs } from '../logic/validate';
import { InkBoard } from './InkBoard';

/** The gentlest ways to make a drawing solvable. It looks for them only once it is open. */
export function RepairSheet({ open, inks, ink, partnerName, onInks, onGivens, onClose }: {
  open: boolean; inks: Uint8Array; ink: number; partnerName: string; onInks: (inks: Uint8Array) => void; onGivens: (givens: Given[]) => void; onClose: () => void;
}) {
  const [found, setFound] = useState<Repairs | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    let gone = false;
    setFound(null);
    void suggestRepairsSliced(inksToMask(inks), GIFT_SIZE, () => gone).then((repairs) => { if (!gone) setFound(repairs); });
    return () => { gone = true; };
  }, [open, inks]);
  const fixes = useMemo(() => (found ? orderRepairs(found) : []), [found]);
  const row = 'flex w-full items-center gap-3 rounded-card bg-surface-2 p-2 text-left font-bold active:scale-[0.98]';
  return (
    <Sheet open={open} onClose={onClose} title="A gentle nudge" tone="play">
      {!found ? <div className="flex items-center gap-3 py-6"><Spinner label={COPY.searching} /><p>{COPY.searching}</p></div> : fixes.length === 0 ? (
        <Stack gap={4}><p>{COPY.noFix}</p><Button block onClick={onClose}>Keep drawing</Button></Stack>
      ) : (
        <Stack gap={3}>
          {fixes.map((fix) => {
            if (fix.kind === 'givens') {
              return (
                <button key="givens" type="button" className={row} data-testid="ss-fix-givens" onClick={() => { onGivens(fix.cells); onClose(); }}>
                  <InkBoard size={GIFT_SIZE} inks={inks} givens={fix.cells} width={100} label="Your picture, with those grains shown" />
                  <span className="min-w-0 flex-1">{COPY.keepExactly(fix.cells.length, partnerName)}</span>
                </button>
              );
            }
            const next = applyFlip(inks, GIFT_SIZE, fix, ink);
            const [r, c] = [Math.floor(fix.i / GIFT_SIZE), fix.i % GIFT_SIZE];
            return (
              <button key={fix.i} type="button" className={row} data-testid="ss-fix-flip" onClick={() => { onInks(next); onClose(); }}>
                <InkBoard size={GIFT_SIZE} inks={next} mark={fix.i} width={100} label="Your picture with this fix" />
                <span className="min-w-0 flex-1">{fix.to ? COPY.addGrain(r, c) : COPY.brushGrain(r, c)}</span>
              </button>
            );
          })}
        </Stack>
      )}
    </Sheet>
  );
}
