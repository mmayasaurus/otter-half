// React bindings for the shared server clock.
import { useEffect, useReducer, useRef } from 'react';
import { now } from '@/core/sdk';
import { syncedCountdown, type CountdownOptions, type SyncedCountdown } from './countdownMath';

const bump = (n: number): number => (n + 1) % 1_000_000;

/**
 * The server-synchronised time, re-rendered `hz` times a second (default 4) or every animation frame ('frame').
 * Pass `active: false` to stop re-rendering (the last value is returned). Both phones see the same clock, so
 * anything derived from it — a timer bar, "7 s left" — matches without sending a single message.
 */
export function useSyncedClock(hz: number | 'frame' = 4, active = true): number {
  const [, tick] = useReducer(bump, 0);
  useEffect(() => {
    if (!active) return undefined;
    if (hz === 'frame') {
      let raf = requestAnimationFrame(function loop() {
        tick();
        raf = requestAnimationFrame(loop);
      });
      return () => cancelAnimationFrame(raf);
    }
    const id = setInterval(tick, 1000 / Math.min(60, Math.max(0.2, hz)));
    return () => clearInterval(id);
  }, [hz, active]);
  return now();
}

/**
 * Follow a countdown to `startAt` (server-clock epoch ms). Re-renders exactly when the label changes
 * ('3' → '2' → '1' → 'Go!' → ''), or every frame with `{ smooth: true }` for a progress ring.
 * Returns null while `startAt` is null.
 */
export function useSyncedCountdown(
  startAt: number | null | undefined,
  opts: CountdownOptions & { smooth?: boolean } = {},
): SyncedCountdown | null {
  const { totalMs, goMs, goLabel, smooth = false } = opts;
  const [, tick] = useReducer(bump, 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (startAt == null) return undefined;
    let raf = 0;
    let alive = true;
    const schedule = (): void => {
      if (!alive) return;
      const c = syncedCountdown(startAt, now(), { totalMs, goMs, goLabel });
      if (!Number.isFinite(c.nextChangeMs)) return;
      if (smooth) {
        raf = requestAnimationFrame(() => {
          tick();
          schedule();
        });
      } else {
        timer.current = setTimeout(() => {
          tick();
          schedule();
        }, Math.max(4, c.nextChangeMs + 2));
      }
    };
    tick();
    schedule();
    return () => {
      alive = false;
      if (timer.current !== null) clearTimeout(timer.current);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [startAt, totalMs, goMs, goLabel, smooth]);
  return startAt == null ? null : syncedCountdown(startAt, now(), { totalMs, goMs, goLabel });
}
