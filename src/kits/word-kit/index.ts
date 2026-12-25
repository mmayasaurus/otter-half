// Word Kit: the Word Shore's shared dictionary, word checking, marks, sealed words, Raft lexicon and deep finds.
// The only public entry for app code; unit tests may also use './testing'. Reference: README.md
export type {
  AskOutcome, CheckResult, CheckRules, DeepFind, DictScope, DictSources, Dictionary, LexiconEntry, LexiconEvent,
  LexiconView, Mark, MemberId, PrefixRange, SealedPhrase, SealedWord, Tier, Word,
} from './types';
export { DictionaryLoadError, LexiconError, SealError } from './types';

export { normalizePhrase, normalizeWord } from './normalize';
export { createDictionary } from './dictionary';
export { checkWord } from './check';
export { MARK_LABEL, MARK_RANK, isSolved, letterMask, letterPattern, scoreGuess, sharedLetterCount } from './marks';
export { sharesStem, stems } from './stems';
export { hashSeed } from './hash';
export { LETTER_WEIGHTS, RING_SCORE, TRACE_SCORE, VOWELS, letterAt } from './scoring';
export {
  matchesPhrase, matchesSealed, positionsIn, revealLetters, scoreSealed, sealPhrase, sealWord, sealedLetterAt,
  unsealPhrase, unsealWord,
} from './seal';

export { isKnownFind, loadDictionary, onLexiconEvent, recordFind } from './runtime';
export { useDictionary, useFindStats, useFinds, useLexicon } from './hooks';
export { LEXICON_LIMITS } from './lexicon-core';
export { FIND_MILESTONES } from './finds-core';
