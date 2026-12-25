// Three quiet numbers about this phone's own days (spec 4.9). They never leave it.
import { getPref, setPref } from '@/core/prefs';
import type { DayKey } from '../types';

export interface DaySample { day: DayKey; tucked: boolean; bothIn: boolean; ceiling: boolean }

export const HEALTH_PREF = 'locker.health';
export const KEEP_DAYS = 56;
export const SHOWN_DAYS = 28;

/** Adds or updates one day. Something true earlier that day stays true. */
export function withSample(list: readonly DaySample[], s: DaySample): DaySample[] {
  const before = list.find((d) => d.day === s.day);
  const merged = before
    ? { day: s.day, tucked: before.tucked || s.tucked, bothIn: before.bothIn || s.bothIn, ceiling: before.ceiling || s.ceiling }
    : s;
  return [...list.filter((d) => d.day !== s.day), merged].sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-KEEP_DAYS);
}

export interface Signals { days: number; tuckedShare: number; bothInShare: number; ceilingDays: number }

export function summarize(list: readonly DaySample[]): Signals {
  const recent = list.slice(-SHOWN_DAYS);
  const count = (k: 'tucked' | 'bothIn' | 'ceiling') => recent.filter((d) => d[k]).length;
  const share = (n: number) => (recent.length ? n / recent.length : 0);
  return { days: recent.length, tuckedShare: share(count('tucked')), bothInShare: share(count('bothIn')), ceilingDays: count('ceiling') };
}

export const readSamples = (): DaySample[] => getPref<DaySample[]>(HEALTH_PREF, []);

export function recordSample(s: DaySample): void {
  const list = readSamples();
  const next = withSample(list, s);
  if (JSON.stringify(next) !== JSON.stringify(list)) setPref(HEALTH_PREF, next);
}
