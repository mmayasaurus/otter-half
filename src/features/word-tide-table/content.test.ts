import { describe, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { checkLadder, isLadderStep } from '@/kits/word-puzzle-kit';
import {
  FALLBACK_LADDERS, fill, HOW_TO, LINES, RESULT_LINES, SPECIAL_LINES, SYNC_LINES, TEASES, TIDES,
} from './content';
import { BITES, TEASE_MAX, tideFor } from './rules';

const results = BITES.flatMap((bite) => Object.values(RESULT_LINES[bite]).flat());
const every = [
  ...TIDES.flatMap((t) => t.blurbs), ...TEASES, ...results, ...Object.values(SPECIAL_LINES),
  ...Object.values(SYNC_LINES).flat(), ...Object.values(LINES), ...Object.values(HOW_TO).flatMap((h) => h.steps.map((s) => s.text)),
];

describe('content', () => {
  it('has the amounts the design asks for, with no line twice', () => {
    expect(TIDES).toHaveLength(6);
    expect(TEASES).toHaveLength(30);
    expect(results).toHaveLength(36);
    expect(Object.values(SYNC_LINES).flat()).toHaveLength(10);
    expect(HOW_TO.table.steps).toHaveLength(4);
    for (const bite of BITES) expect(HOW_TO[bite].steps).toHaveLength(3);
    expect(new Set(every.map((l) => l.toLowerCase())).size).toBe(every.length);
  });
  it('keeps teases short enough to send', () => {
    for (const line of TEASES) expect(line.length).toBeLessThanOrEqual(TEASE_MAX);
  });
  it('covers 0 to 18 drops with no gap', () => {
    for (let n = 0; n <= 18; n++) {
      const tide = TIDES.filter((t) => n >= t.min && n <= t.max);
      expect(tide.map((t) => t.id)).toEqual([tideFor(n)]);
    }
  });
  it('never scolds or counts days lost', () => {
    for (const line of every) expect(line).not.toMatch(/streak|missed|did(n't| not) play|haven't played|hurry|before it'?s gone/i);
  });
  it('tells the answer after an unsolved Code or Tangle', () => {
    for (const bite of ['code', 'tangle'] as const) for (const line of RESULT_LINES[bite][0]) expect(line).toContain('{answer}');
    expect(fill('It was {answer}, {other}', { answer: 'MARSH' })).toBe('It was MARSH, {other}');
  });
});

describe('spare ladders', () => {
  const dict = loadTestDictionary();
  it('are sixteen different, honest, everyday ladders', () => {
    expect(FALLBACK_LADDERS).toHaveLength(16);
    expect(new Set(FALLBACK_LADDERS.map((l) => l.start + l.target)).size).toBe(16);
    for (const { start, target, par, path } of FALLBACK_LADDERS) {
      const words = [start, ...path];
      expect(path.at(-1)).toBe(target);
      expect(words.filter((w) => !dict.isCommon(w) || dict.isDenied(w))).toEqual([]);
      for (let i = 1; i < words.length; i++) expect(isLadderStep(words[i - 1]!, words[i]!)).toBe(true);
      expect(checkLadder(dict, start, target).par).toBe(par);
      expect(par).toBeGreaterThanOrEqual(3);
      expect(par).toBeLessThanOrEqual(5);
    }
  });
});
