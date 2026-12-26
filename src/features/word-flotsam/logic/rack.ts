// One rack: how it is made, what it holds, and the small questions the play screen asks about it.
import { rng } from '@/core/gamekit';
import { hashSeed, type Dictionary, type Word } from '@/kits/word-kit';
import { generateRack, isExpected, scramble, solveRack } from '@/kits/word-puzzle-kit';
import { RACK_LENGTH, RACK_RETRIES, RACK_SECONDS } from '../config';
import { ADJECTIVES, NOUNS } from '../data/names';
import type { RackPayload } from './types';

export interface Solution {
  /** Every playable word, longest first, then a-z. Never a denied one. */
  all: Word[];
  common: Word[];
  fullLength: Word[];
}

const SOLVED_KEPT = 8;
const solved = new Map<string, Solution & { maxCommonScore: number }>();

/** Everything these letters can spell. Remembered, because three screens ask about the same rack. */
export function solve(dict: Dictionary, letters: readonly string[]): Solution & { maxCommonScore: number } {
  const key = `${dict.version}|${[...letters].sort().join('')}`;
  let found = solved.get(key);
  if (!found) {
    const { all, common, fullLength, maxCommonScore } = solveRack(dict, { gen: 0, letters: [...letters], stats: { common: 0, all: 0 } }, 3);
    found = { all: [...all], common: [...common], fullLength: [...fullLength], maxCommonScore };
    if (solved.size >= SOLVED_KEPT) solved.delete(solved.keys().next().value as string);
    solved.set(key, found);
  }
  return found;
}

export const isCatch = (word: string): boolean => word.length === RACK_LENGTH;

/** The seven-letter word the results speak of: the first everyday one from a to z. */
export function namedCatch(solution: Pick<Solution, 'common' | 'fullLength'>): Word | null {
  const common = new Set(solution.common);
  return solution.fullLength.filter((w) => common.has(w)).sort()[0] ?? null;
}

export function rackName(seed: number): string {
  const r = rng(hashSeed(String(seed), 'name'));
  return `${r.pick(ADJECTIVES)} ${r.pick(NOUNS)}`;
}

export class RackError extends Error {}

type Generate = (dict: Dictionary, next: () => number) => { letters: string[] };
const fromKit: Generate = (dict, next) => generateRack(dict, next, { length: RACK_LENGTH });

export function makeRackPayload(dict: Dictionary, seed: number, seconds: number = RACK_SECONDS, generate: Generate = fromKit): RackPayload {
  for (let n = 0; n <= RACK_RETRIES; n++) {
    const own = n === 0 ? seed : hashSeed(String(seed), 'retry', String(n));
    const r = rng(own);
    const next = (): number => r.next();
    const { letters } = generate(dict, next);
    const solution = solve(dict, letters);
    const whole = namedCatch(solution);
    if (whole === null) continue;
    const byLength: Record<string, number> = {};
    for (const w of solution.common) byLength[w.length] = (byLength[w.length] ?? 0) + 1;
    return {
      letters: [...scramble(dict, whole, next)],
      seconds,
      byLength,
      commonCount: solution.common.length,
      maxCommonScore: solution.maxCommonScore,
      catchCount: solution.fullLength.length,
      name: rackName(own),
    };
  }
  throw new RackError('No rack with a whole everyday word came up');
}

/** Where a typed letter lands: the first tile showing it that is still on the sand, or -1. */
export function pickIndexForLetter(order: readonly string[], picked: readonly number[], letter: string): number {
  return order.findIndex((ch, i) => ch === letter && !picked.includes(i));
}

export interface Bucket {
  length: number;
  total: number;
  found: number;
}

/** "4 letters: 3 of 11", for every length that has everyday words. */
export function tideChart(byLength: Readonly<Record<string, number>>, words: readonly string[], isAnswer: (word: string) => boolean): Bucket[] {
  return Object.entries(byLength)
    .map(([key, total]) => {
      const length = Number(key);
      return { length, total, found: Math.min(total, words.filter((w) => w.length === length && isAnswer(w)).length) };
    })
    .filter((b) => b.total > 0)
    .sort((a, b) => a.length - b.length);
}

export const chartFor = (dict: Dictionary, rack: Pick<RackPayload, 'byLength'>, words: readonly string[]): Bucket[] =>
  tideChart(rack.byLength, words, (w) => isExpected(dict, w));

export const isCleanSweep = (chart: readonly Bucket[]): boolean => chart.length > 0 && chart.every((b) => b.found === b.total);
