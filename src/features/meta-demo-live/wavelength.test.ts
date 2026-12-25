import { describe, expect, it } from 'vitest';
import {
  HISTORY_MAX,
  INITIAL_WAVE,
  PROMPTS,
  closeness,
  inTune,
  isValidPick,
  promptFor,
  promptIndex,
  scoreRound,
} from './wavelength';

describe('Same Wavelength rules', () => {
  it('accepts whole numbers from 1 to 10 only', () => {
    expect([1, 5, 10].every(isValidPick)).toBe(true);
    expect([0, 11, 2.5, Number.NaN, '4', null, undefined].some(isValidPick)).toBe(false);
  });

  it('scores closeness: 10 for a match, falling away to 0 beyond four apart', () => {
    expect(closeness(7, 7)).toMatchObject({ diff: 0, points: 10, label: 'Same wavelength!' });
    expect(closeness(7, 6).points).toBe(7);
    expect(closeness(2, 4).points).toBe(5);
    expect(closeness(9, 6).points).toBe(3);
    expect(closeness(1, 5).points).toBe(1);
    expect(closeness(1, 6).points).toBe(0);
    expect(closeness(1, 10)).toMatchObject({ diff: 9, points: 0 });
    expect(closeness(3, 8)).toEqual(closeness(8, 3));
  });

  it('has enough prompts, each with both ends labelled', () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(12);
    for (const p of PROMPTS) {
      expect(p.text.endsWith('?')).toBe(true);
      expect(p.low.length).toBeGreaterThan(0);
      expect(p.high.length).toBeGreaterThan(0);
    }
    expect(new Set(PROMPTS.map((p) => p.text)).size).toBe(PROMPTS.length);
  });

  it('walks through every prompt once per cycle, in a different order each game', () => {
    for (const game of [1, 2, 3, 9]) {
      const seen = new Set(Array.from({ length: PROMPTS.length }, (_, i) => promptIndex(game, i + 1)));
      expect(seen.size).toBe(PROMPTS.length);
    }
    const order = (game: number): number[] => Array.from({ length: 6 }, (_, i) => promptIndex(game, i + 1));
    expect(order(1)).not.toEqual(order(2));
    expect(promptFor(1, 1)).toBe(PROMPTS[promptIndex(1, 1)]);
    // Same on both phones, any time.
    expect(promptIndex(4, 7)).toBe(promptIndex(4, 7));
  });

  it('folds a round into the room once, however many times it is asked', () => {
    const once = scoreRound(INITIAL_WAVE, 1, 1, { a: 4, b: 5 });
    expect(once).toMatchObject({ total: 7, played: 1, perfect: 0 });
    expect(once.history[0]).toMatchObject({ round: 1, points: 7, picks: { a: 4, b: 5 } });
    expect(scoreRound(once, 1, 1, { a: 4, b: 5 })).toBe(once);
    const twice = scoreRound(once, 1, 2, { a: 8, b: 8 });
    expect(twice).toMatchObject({ total: 17, played: 2, perfect: 1 });
    expect(twice.history.map((h) => h.round)).toEqual([2, 1]);
  });

  it('ignores incomplete or invalid picks', () => {
    expect(scoreRound(INITIAL_WAVE, 1, 1, { a: 4 })).toBe(INITIAL_WAVE);
    expect(scoreRound(INITIAL_WAVE, 1, 1, { a: 4, b: 40 })).toBe(INITIAL_WAVE);
  });

  it('remembers only the last few rounds and reports the average', () => {
    let s = INITIAL_WAVE;
    for (let r = 1; r <= HISTORY_MAX + 3; r++) s = scoreRound(s, 1, r, { a: 5, b: 5 });
    expect(s.history).toHaveLength(HISTORY_MAX);
    expect(s.history[0].round).toBe(HISTORY_MAX + 3);
    expect(s.played).toBe(HISTORY_MAX + 3);
    expect(inTune(s)).toBe('10.0');
    expect(inTune(INITIAL_WAVE)).toBe('–');
  });
});
