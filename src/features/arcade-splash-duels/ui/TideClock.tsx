// The draining time bar every splash shares. Written to directly, so it never costs a React render.
import { useImperativeHandle, useRef } from 'react';
import type { Ref } from 'react';

export interface TideClockHandle { set(leftMs: number, windowMs: number): void }

export const LAST_MS = 3000;

export function TideClock({ ref }: { ref?: Ref<TideClockHandle> }) {
  const bar = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const low = useRef(false);
  useImperativeHandle(ref, () => ({
    set: (leftMs, windowMs) => {
      if (bar.current) bar.current.style.transform = `translateX(${(Math.max(0, Math.min(1, leftMs / windowMs)) - 1) * 100}%)`;
      const now = leftMs <= LAST_MS && leftMs > 0;
      if (now !== low.current) {
        low.current = now;
        if (root.current) root.current.dataset.low = now ? 'true' : 'false';
      }
    },
  }), []);
  return (
    <div ref={root} className="group relative mx-3 h-3.5 overflow-hidden rounded-pill border border-cove/40 bg-surface data-[low=true]:border-warn" data-testid="sd-clock" role="presentation">
      <div ref={bar} className="absolute inset-0 bg-cove group-data-[low=true]:bg-warn">
        <svg viewBox="0 0 12 14" preserveAspectRatio="none" className="absolute inset-y-0 left-full h-full w-2 text-cove group-data-[low=true]:text-warn" aria-hidden="true">
          <path d="M0 0C8 2 2 6 7 8c5 2 0 5 0 6H0Z" fill="currentColor" />
        </svg>
        <span className="absolute inset-x-2 top-0.5 h-1 rounded-pill bg-surface/40" />
      </div>
    </div>
  );
}
