// Month bit masks: one number per 'YYYY-MM', bit (dayOfMonth - 1). Setting a bit twice changes nothing.
import type { DayKey } from './types';

export type MonthMasks = Record<string, number>;

export const monthOf = (day: DayKey): string => day.slice(0, 7);
export const dayOfMonth = (day: DayKey): number => Number(day.slice(8, 10));

export function setBit(mask: number, dom: number): number {
  return ((mask >>> 0) | (1 << (dom - 1))) >>> 0;
}
export function hasBit(mask: number | undefined, dom: number): boolean {
  return (((mask ?? 0) >>> 0) & (1 << (dom - 1))) !== 0;
}
export function popcount(mask: number): number {
  let n = 0;
  for (let v = mask >>> 0; v !== 0; v &= v - 1) n++;
  return n;
}

export function hasDay(masks: MonthMasks | undefined, day: DayKey): boolean {
  return hasBit(masks?.[monthOf(day)], dayOfMonth(day));
}
/** A copy of `masks` with the day's bit set. */
export function withDay(masks: MonthMasks | undefined, day: DayKey): MonthMasks {
  const month = monthOf(day);
  return { ...(masks ?? {}), [month]: setBit(masks?.[month] ?? 0, dayOfMonth(day)) };
}
export function countDays(masks: MonthMasks | undefined): number {
  let n = 0;
  for (const mask of Object.values(masks ?? {})) n += popcount(Number(mask) || 0);
  return n;
}
/** Days kept as one key each ({ '2026-03': { '09': 1 } }) as month masks. */
export function masksOf(days: Record<string, Record<string, unknown>> | undefined): MonthMasks {
  const out: MonthMasks = {};
  for (const [month, set] of Object.entries(days ?? {})) out[month] = Object.keys(set ?? {}).reduce((mask, dom) => setBit(mask, Number(dom)), 0);
  return out;
}
/** Bitwise OR of several mask maps. */
export function orMasks(...all: Array<MonthMasks | undefined>): MonthMasks {
  const out: MonthMasks = {};
  for (const masks of all) {
    for (const [month, mask] of Object.entries(masks ?? {})) out[month] = (((out[month] ?? 0) | (Number(mask) || 0)) >>> 0);
  }
  return out;
}
