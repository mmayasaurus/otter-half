// Warmth arithmetic (spec 4.2). Pure.
import { COVE } from '../constants';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** What one care entry is worth: 5..15, 7..17 on a gentle day, 1 from the fourth entry of a kind that day. */
export function computeWarmth(i: { minutes?: number; gentle: boolean; sameKindBefore: number }): number {
  if (i.sameKindBefore >= COVE.warmthFullPerKind) return COVE.warmthRepeat;
  const base = i.gentle ? COVE.warmthGentleBase : COVE.warmthBase;
  const minutes = i.minutes;
  const bonus = minutes === undefined || !Number.isFinite(minutes) ? 0 : clamp(Math.floor(minutes) - 1, 0, COVE.warmthMinuteBonusMax);
  return base + bonus;
}

/** Split a gain between the bank (capacity 90) and overflow. Nothing is dropped. */
export function bankWarmth(current: number, gained: number): { add: number; overflow: number } {
  const have = clamp(Number.isFinite(current) ? current : 0, 0, COVE.warmthBank);
  const gain = Math.max(0, Number.isFinite(gained) ? gained : 0);
  const add = Math.min(gain, Math.max(0, COVE.warmthBank - have));
  return { add, overflow: gain - add };
}

/** The stored value as the meter shows it. */
export const clampWarmth = (stored: unknown): number =>
  clamp(typeof stored === 'number' && Number.isFinite(stored) ? Math.round(stored) : 0, 0, COVE.warmthBank);

/** Fur loft for <Otter loft>: three steps at 30 and 60. */
export function loftFor(warmth: number): number {
  return warmth >= COVE.loftSteps[1] ? 1 : warmth >= COVE.loftSteps[0] ? 0.6 : 0.25;
}
