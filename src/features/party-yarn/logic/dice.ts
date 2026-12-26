// Which two dice lie on which turn (spec 4.2). Pure, and the same on both phones.
import { createRng } from '@/core/match/rng';
import type { Claim } from './types';

export function pickDice(allowed: readonly string[], seed: string, length: number): string[] {
  const need = 2 * length;
  const pool = createRng(seed).fork('dice').shuffle([...new Set(allowed)].sort());
  if (pool.length === 0) return [];
  return Array.from({ length: need }, (_, i) => pool[i % pool.length]!);
}

export const diceForTurn = (dice: readonly string[], t: number): [string, string] => [dice[2 * (t - 1)] ?? '', dice[2 * (t - 1) + 1] ?? ''];

export const claims = (claim: Claim | undefined, die: 0 | 1): boolean => claim === 'ab' || claim === (die === 0 ? 'a' : 'b');

/** The claim after tapping a die. "Neither" goes away as soon as a die is worked in. */
export function toggleDie(claim: Claim | undefined, die: 0 | 1): Claim | undefined {
  const a = claims(claim, 0) !== (die === 0);
  const b = claims(claim, 1) !== (die === 1);
  return a && b ? 'ab' : a ? 'a' : b ? 'b' : undefined;
}

const capital = (label: string): string => label.replace(/(^|\s)(\p{L})/gu, (_, gap: string, first: string) => gap + first.toUpperCase());

/** Nobody named the story, so its first two dice do. */
export function fallbackTitle(labels: readonly (string | undefined)[]): string {
  const [one, two] = labels.map((l) => (l ? capital(l) : ''));
  if (one && two) return `The ${one} and the ${two}`;
  return one || two ? `The ${one || two}` : 'A Yarn Without a Name';
}
