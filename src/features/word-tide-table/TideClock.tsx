// The Tangle clock: a count-up beside a small sea that fills over three minutes. Reads the time from `startedAt`.
import { useEffect, useState, type ReactElement } from 'react';
import { now } from '@/core/sdk';
import { clock, TANGLE_CAP_MS } from './rules';

export function useElapsed(startedAt: number | undefined, stopped: boolean): number {
  const read = () => (startedAt === undefined ? 0 : Math.min(Math.max(0, now() - startedAt), TANGLE_CAP_MS));
  const [ms, setMs] = useState(read);
  useEffect(() => {
    if (startedAt === undefined || stopped) return;
    const tick = () => setMs(Math.min(Math.max(0, now() - startedAt), TANGLE_CAP_MS));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [startedAt, stopped]);
  return ms;
}

export function TideClock({ ms }: { ms: number }): ReactElement {
  const minutes = Math.floor(ms / 60_000);
  return (
    <div className="flex items-center gap-3">
      <span role="timer" aria-live="off" className="nums min-w-16 font-display text-3xl leading-none font-bold">{clock(ms)}</span>
      <span aria-hidden="true" className="relative h-6 w-28 overflow-hidden rounded-pill border-2 border-line-strong bg-surface-2">
        <span className="absolute inset-y-0 left-0 bg-cove transition-[width] duration-300 ease-linear motion-reduce:transition-none" style={{ width: `${(ms / TANGLE_CAP_MS) * 100}%` }}>
          <svg viewBox="0 0 8 24" preserveAspectRatio="none" className="absolute inset-y-0 -right-1.5 h-full w-2 text-cove">
            <path d="M0 0 q8 4 4 8 t0 8 t2 8 H0 Z" fill="currentColor" />
          </svg>
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {minutes === 0 ? 'The clock is running.' : minutes >= 3 ? 'Three minutes. The clock has stopped counting.' : `${minutes} minute${minutes === 1 ? '' : 's'}.`}
      </span>
    </div>
  );
}
