import { describe, expect, it, vi } from 'vitest';
import { checkWord } from './check';
import { createDictionary } from './dictionary';
import { loadTestDictionary } from './testing';
import type { CheckRules, LexiconEntry, LexiconView } from './types';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

const states: Record<string, LexiconEntry['status'] | undefined> = { yeet: 'vouched' };
const lexicon: LexiconView = {
  isVouched: (word) => states[word] === 'vouched',
  stateOf: (word) => states[word],
  canAsk: (word) => states[word] === undefined,
};
const dict = createDictionary({
  scope: 'core', version: 't', base: 'diet\nedit\notter\ntide\ntides\ntied\n', common: 'tide', deny: 'diet', lexicon,
});

describe('checkWord', () => {
  it.each<[string, CheckRules, object]>([
    [' Tide ', {}, { ok: true, word: 'tide', tier: 'common', deepFind: false }],
    ['ti-de', {}, { ok: false, word: null, reason: 'not-letters', canVouch: false }],
    ['ti', { minLength: 3 }, { ok: false, word: 'ti', reason: 'too-short', canVouch: false }],
    ['tides', { maxLength: 4 }, { ok: false, word: 'tides', reason: 'too-long', canVouch: false }],
    ['diet', { mustInclude: 'o' }, { ok: false, word: 'diet', reason: 'rule', rule: 'mustInclude', canVouch: false }],
    ['otter', { allowedLetters: 'tide' }, { ok: false, word: 'otter', reason: 'rule', rule: 'allowedLetters', canVouch: false }],
    ['otter', { multiset: 'oterx' }, { ok: false, word: 'otter', reason: 'rule', rule: 'multiset', canVouch: false }],
    ['edit', { multiset: 'tide' }, { ok: true, word: 'edit', tier: 'all', deepFind: true }],
    ['tied', { seen: new Set(['tied']) }, { ok: false, word: 'tied', reason: 'repeat', canVouch: false }],
    ['yeet', {}, { ok: true, word: 'yeet', tier: 'lexicon', deepFind: false }],
    ['yeet', { allowLexicon: false }, { ok: false, word: 'yeet', reason: 'unknown', canVouch: false, vouch: undefined }],
    ['zorp', {}, { ok: false, word: 'zorp', reason: 'unknown', canVouch: true }],
    ['zorp', { allowLexicon: false }, { ok: false, word: 'zorp', reason: 'unknown', canVouch: false }],
  ])('%j with %j', (raw, rules, expected) => expect(checkWord(dict, raw, rules)).toEqual(expected));

  it('reports how an earlier ask went', () => {
    states.zorp = 'asked';
    expect(checkWord(dict, 'zorp')).toEqual({ ok: false, word: 'zorp', reason: 'unknown', canVouch: false, vouch: 'asked' });
    states.zorp = 'declined';
    expect(checkWord(dict, 'zorp')).toMatchObject({ canVouch: false, vouch: 'declined' });
    delete states.zorp;
  });

  it('names the first failing step when several fail', () => {
    const rules: CheckRules = {
      minLength: 4, maxLength: 5, mustInclude: 'q', allowedLetters: 'xyz', multiset: 'x', seen: new Set(['otter']),
    };
    const reason = (raw: string, r: CheckRules): string => {
      const result = checkWord(dict, raw, r);
      return result.ok ? 'ok' : (result.rule ?? result.reason);
    };
    expect(reason('a-', rules)).toBe('not-letters');
    expect(reason('ab', rules)).toBe('too-short');
    expect(reason('abcdef', rules)).toBe('too-long');
    expect(reason('otter', rules)).toBe('mustInclude');
    expect(reason('otter', { ...rules, mustInclude: 'o' })).toBe('allowedLetters');
    expect(reason('otter', { ...rules, mustInclude: 'o', allowedLetters: 'oter' })).toBe('multiset');
    expect(reason('otter', { seen: rules.seen, multiset: 'ottre' })).toBe('repeat');
    expect(reason('zorp', { seen: new Set(['zorp']) })).toBe('repeat');
  });

  it('reads rule strings loosely: any case, other characters ignored', () => {
    expect(checkWord(dict, 'tide', { mustInclude: 'T', allowedLetters: 'T-I D.E', multiset: 'EDIT!' }).ok).toBe(true);
    expect(checkWord(dict, 'tide', { mustInclude: '' }).ok).toBe(true);
    expect(checkWord(dict, 'tide', { allowedLetters: '' })).toMatchObject({ rule: 'allowedLetters' });
  });

  it('uses the lengths of the dictionary by default', () => {
    expect(checkWord(dict, 'ab')).toMatchObject({ reason: 'too-short' });
    expect(checkWord(dict, 'abcdefghi')).toMatchObject({ reason: 'too-long' });
  });

  it('accepts a denied dictionary word: guesses are generous', () => {
    const real = loadTestDictionary('core');
    expect(checkWord(real, 'kill')).toEqual({ ok: true, word: 'kill', tier: 'all', deepFind: false });
    expect(checkWord(real, 'yeet')).toMatchObject({ reason: 'unknown', canVouch: true });
  });
});
