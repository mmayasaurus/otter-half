// Two questions word-kit answers with two tiers (its spec, 4.3). The app CHOOSES answers from the common tier
// (`answerPool`). It EXPECTS players to find familiar words: common ones plus the plain speech beside them
// ("went", "their", "yeah"). Everything counted "of N" is counted with `isExpected`.
import type { Dictionary, Word } from '@/kits/word-kit';

/** Counted in every `common` and `required` list this kit returns: familiar and never denied. */
export function isExpected(dict: Dictionary, word: Word): boolean {
  return dict.isFamiliar(word) && !dict.isDenied(word);
}

/**
 * May stand in a list a game shows ("what you both missed"). Plurals and tenses of denied words may not either. The
 * generators keep asking `isDenied`, so a seed still makes the same puzzle and the ring pack stays as reviewed.
 */
export const isShowable = (dict: Dictionary, word: Word): boolean => !dict.isDeniedForm(word);

const VOWEL = /^[aeiou]$/;
export const isVowel = (cell: string): boolean => VOWEL.test(cell);
