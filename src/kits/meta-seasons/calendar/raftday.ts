// Raft Day (4.5): the monthly return of the pairing date, clamped to shorter months.
import type { DayKey } from '../types';
import { daysInMonth, toDayKey, ymd } from './dates';

/** Raft Day n (n >= 1): n calendar months after the pairing day, day of month clamped. */
export function raftDayDate(n: number, pairedDay: DayKey): DayKey {
  const { y, m, d } = ymd(pairedDay);
  const idx = y * 12 + (m - 1) + Math.max(0, Math.floor(n));
  const yy = Math.floor(idx / 12);
  const mm = (idx % 12) + 1;
  return toDayKey(yy, mm, Math.min(d, daysInMonth(yy, mm)));
}

/** n when `day` is Raft Day n, else null. The pairing day itself is not a Raft Day. */
export function raftDayNumberOn(day: DayKey, pairedDay: DayKey): number | null {
  const a = ymd(pairedDay);
  const b = ymd(day);
  const n = (b.y - a.y) * 12 + (b.m - a.m);
  if (n < 1) return null;
  return raftDayDate(n, pairedDay) === day ? n : null;
}

/** How many Raft Days have happened up to and including `day` (0 before the first). */
export function raftDaysSoFar(day: DayKey, pairedDay: DayKey): number {
  const a = ymd(pairedDay);
  const b = ymd(day);
  const n = (b.y - a.y) * 12 + (b.m - a.m);
  if (n < 1) return 0;
  return raftDayDate(n, pairedDay) <= day ? n : n - 1;
}

export function raftDayQuestion<T>(n: number, monthly: readonly T[], yearly: readonly T[]): T {
  if (n % 12 === 0) return yearly[(((n / 12 - 1) % yearly.length) + yearly.length) % yearly.length];
  return monthly[(((n - 1) % monthly.length) + monthly.length) % monthly.length];
}
