import { describe, expect, it } from 'vitest';
import {
  applyCipherGuess, cipherConflicts, cipherDigest, cipherGate, encipher, invertKey, isCipherSolved, makeCipherKey,
  makeCipherPuzzle, pickStarters,
} from './cipher';
import { forgeRng } from './stream';
import { GEN_VERSION } from './version';

const KEY = 'brnetvximphzjakdusyclqgofw';
const NOTE = 'Meet me by the tide pools at seven.';

/** The full, correct mapping: cipher letter -> plain letter. */
const solutionFor = (key: string) => Object.fromEntries([...key].map((c, i) => [c, String.fromCharCode(97 + i)]));

describe('key and encipher', () => {
  it('matches the golden values', () => {
    expect(makeCipherKey(forgeRng(12345))).toBe(KEY);
    expect(encipher(NOTE, KEY)).toBe('Jttc jt rf cit cmet dkkzy bc ytqta.');
  });
  it('is a permutation with no fixed point, and undoes itself', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const key = makeCipherKey(forgeRng(seed));
      expect(new Set(key).size).toBe(26);
      expect([...key].some((c, i) => c.charCodeAt(0) - 97 === i)).toBe(false);
      expect(encipher(encipher(NOTE, key), invertKey(key))).toBe(NOTE);
    }
  });
  it('folds accents and leaves everything else alone', () => {
    expect(encipher(encipher('Café, 7 pm! ☂', KEY), invertKey(KEY))).toBe('Cafe, 7 pm! ☂');
  });
  it('spells out the Latin letters that are not just an accent', () => {
    const readBack = (text: string) => encipher(encipher(text, KEY), invertKey(KEY));
    expect(readBack('straße æther øl łódź þing')).toBe('strasse aether ol lodz thing');
    expect(readBack('Æther ÆTHER GROẞ Øre Ł')).toBe('Aether AETHER GROSS Ore L');
    expect(encipher('straße æther øl łódź', KEY)).not.toMatch(/[^a-z ]/);
  });
  it('leaves other alphabets whole and says how much stays readable', () => {
    const note = 'мой ёж, my dear';
    expect(encipher(note, KEY)).toMatch(/^мой ёж, /);
    expect(cipherGate(note).unhidden).toBe(5);
    expect(cipherGate('Smørrebrød? Ja, 2 × ☂!').unhidden).toBe(0);
  });
  it('refuses a broken key', () => {
    expect(() => encipher('hi', 'abc')).toThrow(RangeError);
    expect(() => invertKey('a'.repeat(26))).toThrow(RangeError);
  });
});

describe('cipherGate', () => {
  it.each([
    [NOTE, 27, 15, 4, false, true, 4],
    ['The kettle is on and the good blanket is warm. Come home whenever you like.', 59, 20, 7, false, true, 2],
    ['Our raft, our rules: whoever finds the last sock does not have to fold the laundry this week.', 73, 18, 6, true, true, 0],
    ['I love you.', 8, 7, 2, false, false, 3],
    ['You left your scarf on the ferry again, so I am keeping it as a ransom until you bring me a cinnamon bun.', 81, 19, 13, true, true, 0],
    ['Zzz.', 3, 1, 1, false, false, 0],
    ['', 0, 0, 0, false, false, 0],
  ])('%s', (text, letters, distinct, shortWords, ok, sendable, starters) => {
    expect(cipherGate(text)).toEqual({ letters, distinct, shortWords, ok, sendable, starters, unhidden: 0 });
  });
  it("reads don't as one word of four letters", () => {
    expect(cipherGate("don't").shortWords).toBe(0);
    expect(cipherGate('I’m').shortWords).toBe(1);
  });
  it('gives at least one starter to a long note with little variety', () => {
    expect(cipherGate('noon moon '.repeat(10) + 'sit').starters).toBeGreaterThanOrEqual(1);
  });
});

describe('starters', () => {
  it('gives away the most frequent letters', () => {
    expect(pickStarters(NOTE, KEY, 4)).toEqual({ t: 'e', c: 't', j: 'm', k: 'o' });
    expect(pickStarters(NOTE, KEY, 0)).toEqual({});
  });
});

describe('solving without the plaintext', () => {
  const { puzzle, key, gate } = makeCipherPuzzle(NOTE, forgeRng(12345));
  const solution = solutionFor(key);

  it('packs what each side needs', () => {
    expect(key).toBe(KEY);
    expect(gate.sendable).toBe(true);
    expect(puzzle).toEqual({
      gen: GEN_VERSION, cipherText: 'Jttc jt rf cit cmet dkkzy bc ytqta.', digest: cipherDigest(NOTE),
      starters: { t: 'e', c: 't', j: 'm', k: 'o' },
    });
    expect(JSON.stringify(puzzle).toLowerCase()).not.toContain('seven');
  });
  it('shows the half-developed note', () => {
    expect(applyCipherGuess(puzzle.cipherText, puzzle.starters)).toBe('Meet me __ t_e t__e _oo__ _t _e_e_.');
  });
  it('knows a solve from a near miss', () => {
    expect(isCipherSolved(puzzle, solution)).toBe(true);
    const { r: _gone, ...missing } = solution;
    expect(isCipherSolved(puzzle, missing)).toBe(false);
    expect(isCipherSolved(puzzle, { ...solution, t: solution.c, c: solution.t })).toBe(false);
    expect(isCipherSolved(puzzle, { ...solution, t: solution.c })).toBe(false);
    expect(isCipherSolved(puzzle, {})).toBe(false);
  });
  it('reports plain letters used twice', () => {
    expect(cipherConflicts({ a: 'e', b: 'e', c: 't', d: 'x', q: 'x' })).toEqual(['e', 'x']);
    expect(cipherConflicts(solution)).toEqual([]);
  });
  it('digest ignores case, accents, spacing and punctuation', () => {
    expect(cipherDigest('Café time!')).toBe(cipherDigest('cafe TIME'));
    expect(cipherDigest('a')).toBe(3826002220);
  });
});
