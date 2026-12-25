// The seeded bag. Frozen for ever: old games replay through exactly this generator and shuffle, which is why
// the kit owns them instead of borrowing the game kit's rng.
import { ALPHABET } from './rules';
import type { Rng, TileRules } from './types';

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates, high index down. */
export function shuffleInPlace(a: string[], r: Rng): void {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const held = a[i]!;
    a[i] = a[j]!;
    a[j] = held;
  }
}

/** All 82 tiles in draw order. */
export function shuffledBag(seed: number, rules: TileRules): string[] {
  const list: string[] = [];
  for (const letter of ALPHABET) {
    for (let n = rules.distribution[letter] ?? 0; n > 0; n--) list.push(letter);
  }
  for (let n: number = rules.blanks; n > 0; n--) list.push('?');
  shuffleInPlace(list, mulberry32(seed));
  return list;
}

/** `rack` without `letters` (first matching occurrence each), or null when one of them is not there. */
export function takeFromRack(rack: readonly string[], letters: readonly string[]): string[] | null {
  const left = rack.slice();
  for (const letter of letters) {
    const at = left.indexOf(letter);
    if (at < 0) return null;
    left.splice(at, 1);
  }
  return left;
}

/** The bag after a swap at log position `moveIndex`: what was left, plus the returned tiles, reshuffled. */
export function reshuffleAfterSwap(
  remaining: readonly string[],
  returned: readonly string[],
  seed: number,
  moveIndex: number,
): string[] {
  const pool = [...remaining, ...returned];
  shuffleInPlace(pool, mulberry32((seed ^ Math.imul(moveIndex + 1, 0x9e3779b1)) >>> 0));
  return pool;
}
