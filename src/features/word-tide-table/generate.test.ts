import { describe, expect, it } from 'vitest';
import { loadTestDictionary, makeTestDictionary } from '@/kits/word-kit/testing';
import { ForgeError, isLadderStep } from '@/kits/word-puzzle-kit';
import type { generateLadder } from '@/kits/word-puzzle-kit';
import { FALLBACK_LADDERS } from './content';
import { generateDay } from './generate';
import { openTable } from './rules';

const dict = loadTestDictionary();
const day = (seed: number, more: Partial<Parameters<typeof generateDay>[2]> = {}) =>
  openTable(generateDay(dict, seed, { key: 'k', codeLength: 5, ...more }), 'k');

describe('generateDay', () => {
  it('makes the same table from the same seed', () => {
    expect(generateDay(dict, 7, { key: 'k', codeLength: 5 })).toEqual(generateDay(dict, 7, { key: 'k', codeLength: 5 }));
    expect(day(7)).not.toEqual(day(8));
  });
  it('has not quietly changed what a seed produces', () => {
    const sevens = ['lantern', 'harbour', 'dolphin', 'seaweed', 'compass'];
    const fives = ['marsh', 'shell', 'otter', 'beach', 'coral'];
    const fours = ['sand', 'send', 'seed', 'reed', 'reef', 'band', 'bend', 'bead', 'beam', 'seam', 'seal', 'real', 'reel', 'feel', 'feed', 'deed', 'deep', 'seep'];
    const words = [...sevens, ...fives, ...fours];
    const small = makeTestDictionary({ words, common: words });
    const made = generateDay(small, 2024, { key: '2027-01-12', codeLength: 5 });
    expect(openTable(made, '2027-01-12')).toMatchInlineSnapshot(`
      {
        "code": {
          "answer": "otter",
          "len": 5,
        },
        "stones": {
          "commonPath": [
            "seed",
            "send",
            "bend",
          ],
          "par": 3,
          "start": "reed",
          "target": "bend",
        },
        "tangle": {
          "answer": "seaweed",
          "letters": "eedewas",
          "lockIndex": 4,
        },
      }
    `);
  });
  it('keeps every promise over many seeds', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const codeLength = ([4, 5, 6] as const)[seed % 3]!;
      const { code, tangle, stones } = day(seed * 7919, { codeLength });
      expect(code.answer).toHaveLength(codeLength);
      expect(dict.isCommon(code.answer)).toBe(true);

      expect(tangle.answer).toHaveLength(7);
      expect([...tangle.letters].sort()).toEqual([...tangle.answer].sort());
      expect(tangle.letters).not.toBe(tangle.answer);
      expect(dict.has(tangle.letters)).toBe(false);
      expect(tangle.letters[0]).not.toBe(tangle.answer[0]);
      expect(new Set(tangle.answer).size).toBeGreaterThanOrEqual(5);
      expect(dict.anagrams(tangle.answer, 'all')).toEqual([tangle.answer]);
      expect(tangle.lockIndex).toBeGreaterThanOrEqual(2);
      expect(tangle.lockIndex).toBeLessThanOrEqual(6);

      expect(stones.par).toBeGreaterThanOrEqual(3);
      expect(stones.par).toBeLessThanOrEqual(5);
      expect(stones.commonPath.length).toBeLessThanOrEqual(6);
      expect(stones.commonPath.at(-1)).toBe(stones.target);
      const rungs = [stones.start, ...stones.commonPath];
      for (let i = 1; i < rungs.length; i++) expect(isLadderStep(rungs[i - 1]!, rungs[i]!)).toBe(true);
      expect(rungs).not.toContain(code.answer);
    }
  }, 30_000);
  it('steers away from recent answers', () => {
    const first = day(42);
    const next = day(42, { avoid: new Set([first.code.answer, first.tangle.answer]) });
    expect(next.code.answer).not.toBe(first.code.answer);
    expect(next.tangle.answer).not.toBe(first.tangle.answer);
    expect(next.stones).toEqual(first.stones);
  });
  it('falls back on an authored ladder', () => {
    const none: typeof generateLadder = () => { throw new ForgeError('exhausted', 'none'); };
    const short: typeof generateLadder = () => ({ gen: 1, start: 'sand', target: 'wand', par: 1, commonPath: ['sand', 'wand'] });
    for (const ladder of [none, short]) {
      const { stones } = day(5, { ladder });
      expect(FALLBACK_LADDERS.some((l) => l.start === stones.start && l.target === stones.target && l.par === stones.par)).toBe(true);
    }
  });
  it('lets real faults through', () => {
    const broken: typeof generateLadder = () => { throw new TypeError('boom'); };
    expect(() => day(5, { ladder: broken })).toThrow('boom');
  });
});
