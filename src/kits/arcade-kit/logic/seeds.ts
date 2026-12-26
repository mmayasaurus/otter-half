// Seed helpers (spec 3.2). The hash and generator are the platform game kit's; nothing is re-implemented here.
import { randomSeed, rng, seedFrom as coreSeedFrom } from '@/core/gamekit/rng';
import type { Seed } from '../types';

export { rng };

/** A fresh non-deterministic uint32 seed. */
export function newSeed(): Seed {
  return randomSeed();
}

/** Stable string/number hash to a uint32 (the game kit's seedFrom, re-exported). */
export function seedFrom(...parts: Array<string | number>): Seed {
  return coreSeedFrom(...parts);
}

/** The daily seed for a Raft: depends only on the space id, the date string, the game and the variant. */
export function dailySeedFor(spaceId: string, raftDay: string, gameId: string, variantId: string): Seed {
  return coreSeedFrom('dip', spaceId, raftDay, gameId, variantId);
}

/** Whole days since 1970-01-01 for a 'YYYY-MM-DD' key (calendar arithmetic, no time zones involved). */
export function dayNumber(raftDay: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raftDay);
  if (!m) throw new RangeError(`not a day key: ${raftDay}`);
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
}

/** A 'YYYY-MM-DD' key that names a day of the real calendar: links are typed and mangled by people. */
export function isRaftDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && dayFromNumber(dayNumber(value)) === value;
}

/** Inverse of dayNumber. */
export function dayFromNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

/** The day key `delta` days away from `raftDay`. */
export function shiftDay(raftDay: string, delta: number): string {
  return dayFromNumber(dayNumber(raftDay) + delta);
}
