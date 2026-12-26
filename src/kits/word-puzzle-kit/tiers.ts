// Two questions word-kit answers with two tiers (its spec, 4.3). The app CHOOSES answers from the common tier
// (`answerPool`). It EXPECTS players to find familiar words: common ones plus the plain speech beside them
// ("went", "their", "yeah"). Everything counted "of N" is counted with `isExpected`.
import type { Dictionary, Word } from '@/kits/word-kit';
import { UNASKED } from './unasked';

/** Counted in every `common` and `required` list this kit returns: familiar, never denied, never unkind or a brand. */
export function isExpected(dict: Dictionary, word: Word): boolean {
  return dict.isFamiliar(word) && !dict.isDenied(word) && !UNASKED.has(word);
}

const VOWEL = /^[aeiou]$/;
export const isVowel = (cell: string): boolean => VOWEL.test(cell);
