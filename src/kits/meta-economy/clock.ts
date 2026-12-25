// The built-in day clock: the device's own time zone, a day that starts at 04:00 (decision D4), server time.
// `configureRewards({ dayClock })` replaces it once the rhythm kit is wired.
import { now } from './store';
import type { DayClock } from './types';

const ROLLOVER_HOUR = 4;

interface Parts { y: number; m: number; d: number; h: number }

const formats = new Map<string, Intl.DateTimeFormat>();
function partsIn(zone: string, at: number): Parts {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' });
    formats.set(zone, format);
  }
  const out: Record<string, number> = {};
  for (const part of format.formatToParts(at)) out[part.type] = Number(part.value);
  return { y: out.year ?? 1970, m: out.month ?? 1, d: out.day ?? 1, h: out.hour ?? 0 };
}

/** The day label at an instant in a zone. Wall-clock based, so summer time cannot shift the 04:00 line. */
export function dayAt(at: number, zone: string): string {
  const p = partsIn(zone, at);
  const date = new Date(Date.UTC(p.y, p.m - 1, p.d - (p.h < ROLLOVER_HOUR ? 1 : 0)));
  return date.toISOString().slice(0, 10);
}

/** Whole days from label a to label b. */
export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const CHECK_MS = 60_000;

export const builtInClock: DayClock = {
  localDay: (_memberId, atMs) => dayAt(atMs ?? now(), deviceZone()),
  onRollover(cb) {
    let last = dayAt(now(), deviceZone());
    const check = (): void => {
      const today = dayAt(now(), deviceZone());
      if (today === last) return;
      last = today;
      cb();
    };
    const timer = setInterval(check, CHECK_MS);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', check);
    };
  },
};
