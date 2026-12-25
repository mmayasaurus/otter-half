// Named counters: how a value is read (spec 4.2). Pure.
import type { Combine, MemberId, StatValue, StatView } from './types';

export const STAT_NAME = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
export const STAT_NAME_MAX = 50;
export const MARK_NAME_MAX = 40;
export const MARK_KEY_MAX = 38;

export function zeroStat(): StatValue {
  return { r: 0, m: {}, b: {} };
}

/** 'word-dive.plays' → 'word-dive'. */
export function moduleOf(statName: string): string {
  return statName.split('.')[0] ?? '';
}

export function isMarkValue(v: StatValue): boolean {
  return v.u !== undefined;
}

const sum = (map: Record<MemberId, number>): number => Object.values(map).reduce((a, b) => a + b, 0);

/** One number out of a stat, for the members aboard (one or two). `mineExtra` is my private counter. */
export function viewStat(
  v: StatValue,
  view: StatView | Combine,
  members: readonly MemberId[],
  me: MemberId,
  mineExtra = 0,
): number {
  switch (view) {
    case 'mine':
      return (v.m[me] ?? 0) + mineExtra;
    case 'each':
      if (isMarkValue(v)) return members.length < 2 ? 0 : (v.both ?? 0);
      return members.length < 2 ? 0 : Math.min(...members.map((id) => v.m[id] ?? 0));
    case 'best':
      return Math.max(0, ...Object.values(v.b));
    default:
      return isMarkValue(v) ? (v.u ?? 0) : v.r + sum(v.m);
  }
}

/** Distinct keys per member, by anyone, and by both. */
export function markValue(keys: Iterable<readonly [string, ReadonlySet<MemberId>]>, members: readonly MemberId[]): StatValue {
  const out: StatValue = { r: 0, m: {}, b: {}, u: 0, both: 0 };
  for (const [, who] of keys) {
    if (who.size === 0) continue;
    out.u = (out.u ?? 0) + 1;
    for (const id of who) out.m[id] = (out.m[id] ?? 0) + 1;
    if (members.length === 2 && members.every((id) => who.has(id))) out.both = (out.both ?? 0) + 1;
  }
  return out;
}
