// Which ring is today's, and how its petals are ordered. Pure.
import { rng } from '@/core/gamekit';
import { hashSeed } from '@/kits/word-kit';
import type { Dictionary } from '@/kits/word-kit';
import { ringFromPack, ringIndexAt, solveRing } from '@/kits/word-puzzle-kit';
import type { RingPuzzle } from '@/kits/word-puzzle-kit';
import { DRIFT_TRIES, EPOCH_DAY, MIN_REQUIRED, MODULE } from '../config';
import type { DayKey, RingPayload } from '../types';

const DAY_MS = 86_400_000;
const utc = (dayKey: DayKey): number => Date.parse(`${dayKey}T00:00:00Z`);

export const isDayKey = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(utc(value)) && new Date(utc(value)).toISOString().startsWith(value);

/** Whole days since the epoch day; negative before it. Plain date arithmetic, no time zone involved. */
export function dayNumber(dayKey: DayKey): number {
  return Math.round((utc(dayKey) - utc(EPOCH_DAY)) / DAY_MS);
}
export function addDays(dayKey: DayKey, n: number): DayKey {
  return new Date(utc(dayKey) + n * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Pack index for a day, in an order of each Raft's own. The kit walks sets of seven letters, so the same letters
 * (and the full bloom they spell) are more than a year apart. `skip` steps over rings the dictionary has drifted from.
 */
export function ringIndexForDay(spaceId: string, dayKey: DayKey, skip = 0): number {
  return ringIndexAt(hashSeed(MODULE, 'ring-cycle', spaceId), dayNumber(dayKey) + skip);
}

export const ringLetters = (puzzle: Pick<RingPuzzle, 'heart' | 'petals'>): string => puzzle.heart + puzzle.petals.join('');
export const puzzleOf = (letters: string): RingPuzzle => ({ gen: 1, heart: letters[0], petals: [...letters.slice(1)] });

export function payloadFor(dict: Dictionary, puzzle: RingPuzzle, packIndex: number): RingPayload {
  const { required, fullBlooms, maxScore } = solveRing(dict, puzzle);
  const everyday = new Set(required);
  return {
    letters: ringLetters(puzzle),
    packIndex,
    requiredCount: required.length,
    maxScore,
    bloomCount: fullBlooms.filter((w) => everyday.has(w)).length,
  };
}

const isGood = (p: RingPayload): boolean => p.requiredCount >= MIN_REQUIRED && p.bloomCount > 0;

/** The day's ring with its counts, stepping past rings that no longer have enough to find. */
export function makePayload(
  dict: Dictionary,
  spaceId: string,
  dayKey: DayKey,
  puzzleAt: (index: number) => RingPuzzle = ringFromPack,
): RingPayload {
  let payload: RingPayload | null = null;
  for (let skip = 0; skip <= DRIFT_TRIES; skip++) {
    const index = ringIndexForDay(spaceId, dayKey, skip);
    payload = payloadFor(dict, puzzleAt(index), index);
    if (isGood(payload)) break;
  }
  return payload as RingPayload;
}

/** Both phones start a ring with the petals in the same places. */
export function initialOrder(ringKey: string, letters: string): string {
  return rng(hashSeed(MODULE, ringKey, 'order')).shuffle([...letters.slice(1)]).join('');
}

/** A new petal order that always differs from the old one. `random` returns numbers in [0, 1). */
export function swayOrder(order: string, random: () => number): string {
  const next = [...order];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  const out = next.join('');
  return out === order ? order.slice(1) + order[0] : out;
}

/** Is a remembered order still about these petals? */
export function isOrderOf(order: unknown, letters: string): order is string {
  return typeof order === 'string' && [...order].sort().join('') === [...letters.slice(1)].sort().join('');
}

/** At least four of the ring's letters, the heart among them. */
export function fitsLetters(letters: string, word: string): boolean {
  return word.length >= 4 && word.includes(letters[0]) && [...word].every((ch) => letters.includes(ch));
}
