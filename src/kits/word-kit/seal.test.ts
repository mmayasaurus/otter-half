import { describe, expect, it, vi } from 'vitest';
import { hashSeed } from './hash';
import { scoreGuess } from './marks';
import {
  matchesPhrase, matchesSealed, positionsIn, revealLetters, scoreSealed, sealPhrase, sealWord, sealedLetterAt, unsealPhrase,
  unsealWord,
} from './seal';
import { loadTestDictionary } from './testing';
import { SealError } from './types';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

const code = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return error instanceof SealError ? error.code : String(error);
  }
  return 'no error';
};

describe('sealed words', () => {
  it('matches the golden value', () => {
    expect(sealWord('otter', 's4lt')).toEqual({
      v: 1, n: 5, salt: 's4lt', slots: [207181213, 2414920615, 15659498, 1584569450, 1698195906],
    });
  });
  it('gives 26 different slot values for 2,000 salts', () => {
    for (let i = 0; i < 2000; i++) {
      const salt = `salt${i * 7919}`;
      const values = new Set(Array.from({ length: 26 }, (_, c) => hashSeed('wk-seal-1', salt, String(i % 32), String.fromCharCode(97 + c))));
      expect(values.size).toBe(26);
    }
  });
  it('marks 1,000 random guesses exactly like the plain word', () => {
    const words = loadTestDictionary('core').words(5);
    for (let i = 0; i < 1000; i++) {
      const answer = words[(i * 7907) % words.length];
      const guess = words[(i * 104729 + 31) % words.length];
      const sealed = sealWord(answer, `m${i}`);
      expect(scoreSealed(sealed, guess)).toEqual(scoreGuess(answer, guess));
      expect(matchesSealed(sealed, guess)).toBe(answer === guess);
    }
  });
  it('survives a trip through JSON without showing the word', () => {
    const json = JSON.stringify(sealWord('otter', 'k9'));
    expect(json).not.toContain('otter');
    const back = JSON.parse(json);
    expect(matchesSealed(back, 'otter')).toBe(true);
    expect(matchesSealed(back, 'otters')).toBe(false);
    expect(unsealWord(back)).toBe('otter');
  });
  it('answers single-letter hints', () => {
    const sealed = sealWord('otter', 'k9');
    expect(sealedLetterAt(sealed, 2, 't')).toBe(true);
    expect(sealedLetterAt(sealed, 2, 'T')).toBe(true);
    expect(sealedLetterAt(sealed, 0, 't')).toBe(false);
    expect(sealedLetterAt(sealed, 5, 't')).toBe(false);
    expect(sealedLetterAt(sealed, -1, 't')).toBe(false);
    expect(sealedLetterAt(sealed, 2, '')).toBe(false);
  });
  it('rejects bad input', () => {
    for (const word of ['', 'Otter', 'ot ter', 'a'.repeat(33)]) expect(code(() => sealWord(word, 's')), word).toBe('invalid');
    for (const salt of ['', 'a|b']) expect(code(() => sealWord('otter', salt)), salt).toBe('invalid');
    expect(() => scoreSealed(sealWord('otter', 's'), 'tide')).toThrow(RangeError);
  });
  it('rejects a damaged value', () => {
    const sealed = sealWord('otter', 's4lt');
    expect(code(() => unsealWord({ ...sealed, slots: [1, ...sealed.slots.slice(1)] }))).toBe('malformed');
    expect(code(() => unsealWord({ ...sealed, n: 4 }))).toBe('malformed');
    expect(code(() => unsealWord({ ...sealed, v: 2 as 1 }))).toBe('malformed');
    expect(code(() => scoreSealed({ ...sealed, salt: 'other' }, 'otter'))).toBe('malformed');
  });
});

describe('sealed phrases', () => {
  const note = sealPhrase('  Meet me at the  cove, 7pm!  ', 's4lt');

  it('matches the golden value', () => {
    expect(note.shape).toBe('____ __ __ ___ ____, 7__!');
    expect(note.slots).toHaveLength(17);
    expect(note.slots[0]).toBe(173625975);
    expect(note.check).toBe(3257930326);
  });
  it('finds and reveals letters', () => {
    expect(positionsIn(note, 'e')).toEqual([1, 2, 6, 13, 18]);
    expect(positionsIn(note, 'E')).toEqual([1, 2, 6, 13, 18]);
    expect(positionsIn(note, 'z')).toEqual([]);
    expect(positionsIn(note, '7')).toEqual([]);
    expect(revealLetters(note, ['e', 't'])).toBe('_eet _e _t t_e ___e, 7__!');
    expect(revealLetters(note, new Set('zq'))).toBe(note.shape);
  });
  it('compares letters only', () => {
    expect(matchesPhrase(note, 'MEET me at thé cove 7 pm')).toBe(true);
    expect(matchesPhrase(note, 'meetmeatthecovepm')).toBe(true);
    expect(matchesPhrase(note, 'meet me at the cave, 7pm!')).toBe(false);
    expect(matchesPhrase(note, 'meet me')).toBe(false);
    expect(matchesPhrase(note, '')).toBe(false);
  });
  it('reads the whole phrase at the end', () => expect(unsealPhrase(note)).toBe('meet me at the cove, 7pm!'));

  it('copes with digits, emoji and accents', () => {
    const sealed = sealPhrase('Déjà vu 🦦 at 10_30', 'x');
    expect(sealed.shape).toBe('____ __ 🦦 __ 10-30');
    expect(revealLetters(sealed, 'dejavut')).toBe('deja vu 🦦 at 10-30');
    expect(unsealPhrase(sealed)).toBe('deja vu 🦦 at 10-30');
    expect(positionsIn(sealed, 't')).toEqual([sealed.shape.lastIndexOf('_')]);
    expect(matchesPhrase(sealed, 'deja vu at')).toBe(true);
  });
  it('rejects bad input', () => {
    expect(code(() => sealPhrase('7 🦦 !', 's'))).toBe('empty');
    expect(code(() => sealPhrase('a'.repeat(401), 's'))).toBe('too-long');
    expect(sealPhrase('a'.repeat(400), 's').slots).toHaveLength(400);
    expect(code(() => sealPhrase('hello', ''))).toBe('invalid');
    expect(code(() => unsealPhrase({ ...note, check: 1 }))).toBe('malformed');
    expect(code(() => unsealPhrase({ ...note, shape: '__' }))).toBe('malformed');
  });
});
