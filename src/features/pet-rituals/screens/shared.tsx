// Small things several screens use.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useConnection } from '@/core/sdk';
import { Button, formatTime } from '@/core/ui';
import { useCoveSettings, useCoveTotals } from '@/kits/pet-cove-kit';
import { playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterCall } from '@/kits/pet-otter-kit';
import { HOME_COPY } from '../content/raft';
import { warn } from '../data/warn';
import { useRitual } from '../ritual';

/** A time of day the way this phone writes it. */
export const clockLabel = (h: number, m = 0): string => formatTime(new Date(2026, 0, 1, h, m).getTime());

/** Said only while something I wrote has not reached the server yet. */
export function PendingNote(): ReactNode {
  const { pendingWrites } = useConnection();
  return pendingWrites > 0 ? <p role="status" className="text-center text-sm text-ink-2" data-pending>{HOME_COPY.pending}</p> : null;
}

/** The kelp grows with the tides we have shared. */
export const useKelp = (): number => Math.min(1, useCoveTotals().tidesTogether / 200);

/** Re-render every `ms`, and as soon as the page is looked at again. */
export function useTick(ms: number, on = true): void {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!on) return;
    const again = (): void => { if (document.visibilityState === 'visible') bump((n) => n + 1); };
    const timer = setInterval(again, ms);
    document.addEventListener('visibilitychange', again);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', again); };
  }, [ms, on]);
}

/** Two buttons side by side; the main one last, under the thumb. */
export function TwoButtons({ quiet, onQuiet, main, onMain, disabled }: { quiet: string; onQuiet(): void; main: string; onMain(): void; disabled?: boolean }): ReactNode {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      <Button className="flex-1 basis-32" size="lg" variant="ghost" disabled={disabled} onClick={onQuiet}>{quiet}</Button>
      <Button className="flex-1 basis-32" size="lg" disabled={disabled} onClick={onMain}>{main}</Button>
    </div>
  );
}

/** Runs once per mount, also under React's double-mounting in development. */
export function useOnce(run: () => void): void {
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    run();
    // The first render's closure is the one that is wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export const quietly = (what: string, work: Promise<unknown>): void => { work.catch((error: unknown) => warn(what, error)); };

/** My otter's little sounds, unless they are switched off in the Cove. */
export function useOtterCall(): (call: OtterCall) => void {
  const { me } = useRitual();
  const [{ quietCalls }] = useCoveSettings();
  return useCallback((call: OtterCall) => { if (!quietCalls) playOtterCall(call, { memberId: me.id }); }, [quietCalls, me.id]);
}
