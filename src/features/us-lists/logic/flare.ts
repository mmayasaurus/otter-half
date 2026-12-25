// Flares (spec 4.11): an urgent ping naming exactly one item, three a day per person, a minute apart.
import { FLARES_PER_DAY, FLARE_GAP_MS } from '../constants';
import type { FlareLog, LocalDay } from '../types';

export const EMPTY_FLARE_LOG: FlareLog = { day: '', count: 0, lastAt: 0 };

/** May I ping right now? The item is added and pinned either way. */
export function flareGate(log: FlareLog | null | undefined, today: LocalDay, now: number): boolean {
  const l = log ?? EMPTY_FLARE_LOG;
  return (l.day !== today || l.count < FLARES_PER_DAY) && now - l.lastAt >= FLARE_GAP_MS;
}

/** The log after a ping went out. */
export function flareSpent(log: FlareLog | null | undefined, today: LocalDay, now: number): FlareLog {
  const l = log ?? EMPTY_FLARE_LOG;
  return { day: today, count: l.day === today ? l.count + 1 : 1, lastAt: now };
}

/** Pings left today (for the helper line). */
export function flaresLeft(log: FlareLog | null | undefined, today: LocalDay): number {
  const l = log ?? EMPTY_FLARE_LOG;
  return l.day === today ? Math.max(0, FLARES_PER_DAY - l.count) : FLARES_PER_DAY;
}
