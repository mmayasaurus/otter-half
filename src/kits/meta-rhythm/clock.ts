// My current day label: recomputed at 04:00, when the app comes back to the front, and when my zone changes.
import { dayKeyAt, nextRolloverMs } from './daykey';
import { emit } from './events';
import { serverNow } from './platform';
import { zoneOf } from './store';
import type { DayKey, MemberId } from './types';

/** The label of an instant for a member (default: me, now). */
export function localDay(memberId?: MemberId, atMs?: number): DayKey {
  return dayKeyAt(atMs ?? serverNow(), zoneOf(memberId));
}
/** My label right now. */
export const today = (): DayKey => localDay();

const listeners = new Set<() => void>();
let label: DayKey | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;

function schedule(): void {
  clearTimeout(timer);
  const wait = nextRolloverMs(serverNow(), zoneOf()) - serverNow();
  // Long timers drift while a phone sleeps, so wake at least every hour and look again.
  timer = setTimeout(check, Math.min(Math.max(wait, 250), 3_600_000));
}

/** Look at the clock; tells everyone when the label changed. */
export function check(): void {
  const next = today();
  const before = label;
  label = next;
  if (running) schedule();
  if (before === null || before === next) return;
  for (const fn of [...listeners]) fn();
  emit({ type: 'rollover', day: next });
}

function onVisible(): void {
  if (document.visibilityState === 'visible') check();
}

export function subscribeDay(cb: () => void): () => void {
  listeners.add(cb);
  if (!running) {
    running = true;
    check();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size > 0) return;
    running = false;
    clearTimeout(timer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
  };
}

/** The label hooks render: changes only through `check`, so it is stable between renders. */
export function dayLabel(): DayKey {
  return running && label !== null ? label : (label = today());
}
