import { lexiconOf } from './dictionary';
import { lettersOf, normalizeWord } from './normalize';
import type { CheckResult, CheckRules, Dictionary, Word } from './types';

type BrokenRule = 'mustInclude' | 'allowedLetters' | 'multiset';

function brokenRule(word: Word, rules: CheckRules): BrokenRule | null {
  const heart = rules.mustInclude === undefined ? '' : lettersOf(rules.mustInclude);
  if (heart && !word.includes(heart[0])) return 'mustInclude';
  if (rules.allowedLetters !== undefined) {
    const allowed = lettersOf(rules.allowedLetters);
    for (const ch of word) if (!allowed.includes(ch)) return 'allowedLetters';
  }
  if (rules.multiset !== undefined) {
    const left = lettersOf(rules.multiset).split('');
    for (const ch of word) {
      const at = left.indexOf(ch);
      if (at < 0) return 'multiset';
      left.splice(at, 1);
    }
  }
  return null;
}

/** Validates a played word. The first failing step decides the reason: letters, length, rules, repeat, dictionary. */
export function checkWord(dict: Dictionary, raw: string, rules: CheckRules = {}): CheckResult {
  const word = normalizeWord(raw);
  if (word === null) return { ok: false, word: null, reason: 'not-letters', canVouch: false };
  if (word.length < (rules.minLength ?? dict.minLength)) return { ok: false, word, reason: 'too-short', canVouch: false };
  if (word.length > (rules.maxLength ?? dict.maxLength)) return { ok: false, word, reason: 'too-long', canVouch: false };
  const rule = brokenRule(word, rules);
  if (rule) return { ok: false, word, reason: 'rule', rule, canVouch: false };
  if (rules.seen?.has(word)) return { ok: false, word, reason: 'repeat', canVouch: false };

  const tier = dict.tierOf(word);
  if (tier !== null && tier !== 'lexicon') return { ok: true, word, tier, deepFind: dict.isDeepFind(word) };
  const useLexicon = rules.allowLexicon !== false;
  if (useLexicon && dict.inLexicon(word)) return { ok: true, word, tier: 'lexicon', deepFind: false };

  const lexicon = lexiconOf(dict);
  const state = lexicon.stateOf(word);
  return {
    ok: false,
    word,
    reason: 'unknown',
    canVouch: useLexicon && lexicon.canAsk(word),
    ...(state === 'asked' || state === 'declined' ? { vouch: state } : {}),
  };
}
