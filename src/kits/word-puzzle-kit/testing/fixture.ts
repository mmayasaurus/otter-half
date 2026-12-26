// Test helpers. Test-only: nothing that ships imports this file.
import type { Dictionary } from '@/kits/word-kit';
import { makeTestDictionary } from '@/kits/word-kit/testing';
import { forgeRng } from '../stream';
import { FIXTURE_COMMON, FIXTURE_DENIED, FIXTURE_OTHER } from './fixtureWords';

export function smallDictionary(lists: {
  words: readonly string[]; common?: readonly string[]; familiar?: readonly string[]; denied?: readonly string[];
}): Dictionary {
  const common = [...(lists.common ?? [])];
  const familiar = [...(lists.familiar ?? [])];
  return makeTestDictionary({
    words: [...lists.words, ...familiar, ...common], common, familiar, deny: [...(lists.denied ?? [])],
  });
}

/** A brand-new dictionary object every time: two of them stand in for two phones. */
export function fixtureDictionary(): Dictionary {
  return smallDictionary({
    words: [...FIXTURE_OTHER, ...FIXTURE_DENIED], common: FIXTURE_COMMON, denied: FIXTURE_DENIED,
  });
}

/** Bands sized for the fixture dictionary. */
export const FIXTURE_GRID_BAND = [6, 60] as const;
export const FIXTURE_RACK_BAND = [3, 30] as const;

/** Counts how often a generator draws from the caller's rng. */
export function countingRng(seed: number): { next(): number; draws: number } {
  const source = forgeRng(seed);
  return {
    draws: 0,
    next() {
      this.draws++;
      return source.next();
    },
  };
}

/** The letters of a word or rack in a-z order, to compare letter for letter. */
export const sortLetters = (letters: Iterable<string>): string =>
  [...letters].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join('');
