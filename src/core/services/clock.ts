// The app's day helpers: the server-synchronised clock and the device's time zone.
import { useSyncExternalStore } from 'react';
import { now } from '@/core/sdk';
import { createDay, deviceZone } from './day';
import type { DayKey } from './day';

/** Local-day helpers for the signed-in device. See createDay for an instance with an injected clock and zone. */
export const day = createDay({ now, zone: deviceZone });

// One shared ticker wakes every useToday() at local midnight and whenever the app comes back to the foreground.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

function wake(): void {
  listeners.forEach((fn) => fn());
  arm();
}

function arm(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (listeners.size === 0) return;
  // setTimeout is capped at about 24.8 days; a day is far below that. The extra second avoids waking early.
  timer = setTimeout(wake, Math.min(day.msUntilTomorrow() + 1000, 86_400_000));
}

function onVisible(): void {
  if (typeof document === 'undefined' || document.visibilityState === 'visible') wake();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  if (listeners.size === 1) {
    arm();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    if (typeof window !== 'undefined') window.addEventListener('focus', onVisible);
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) {
      if (timer) clearTimeout(timer);
      timer = null;
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      if (typeof window !== 'undefined') window.removeEventListener('focus', onVisible);
    }
  };
}

/** Today's local day key; the component re-renders when the day changes. */
export function useToday(): DayKey {
  return useSyncExternalStore(subscribe, day.today, day.today);
}
