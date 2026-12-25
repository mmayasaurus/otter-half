import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { ROBIN, SAM } from './fixtures';
import { boardOutcome, compareLists, echoTier, longestOf, rawScore, resultOf, setStanding, standingOf, summarise } from './score';

describe('compareLists', () => {
  it('scores the worked example of the spec', () => {
    expect(rawScore(SAM)).toBe(12);
    expect(rawScore(ROBIN)).toBe(11);
    const clash = compareLists(SAM, ROBIN, 'clash');
    expect([clash.scoreA, clash.scoreB]).toEqual([8, 7]);
    expect(clash.shared).toEqual(['sand', 'tide']);
    const echo = compareLists(SAM, ROBIN, 'echo');
    expect([echo.scoreA, echo.scoreB]).toEqual([16, 15]);
  });

  it('follows the points table', () => {
    expect([3, 4, 5, 6, 7, 8, 9].map((n) => rawScore(['x'.repeat(n)]))).toEqual([1, 2, 4, 6, 9, 13, 13]);
  });

  it('handles empty lists', () => {
    expect(compareLists([], [], 'clash')).toEqual({ shared: [], onlyA: [], onlyB: [], scoreA: 0, scoreB: 0 });
    expect(compareLists(SAM, [], 'echo')).toMatchObject({ scoreA: 12, scoreB: 0, shared: [] });
  });

  it('has the same margin under both styles, whatever was found', () => {
    const r = rng('margins');
    const pool = Array.from({ length: 60 }, (_, i) => String.fromCharCode(97 + (i % 26)).repeat(3 + (i % 6)) + i);
    for (let i = 0; i < 200; i++) {
      const a = r.sample(pool, r.int(0, 25));
      const b = r.sample(pool, r.int(0, 25));
      const clash = compareLists(a, b, 'clash');
      const echo = compareLists(a, b, 'echo');
      expect(echo.scoreA - echo.scoreB).toBe(clash.scoreA - clash.scoreB);
      expect(clash.scoreA - clash.scoreB).toBe(rawScore(a) - rawScore(b));
    }
  });
});

describe('outcomes', () => {
  it('names a winner or a draw', () => {
    expect([boardOutcome(3, 2), boardOutcome(2, 3), boardOutcome(0, 0)]).toEqual(['a', 'b', 'draw']);
  });
  it('sorts echoes into tiers', () => {
    expect([0, 2, 3, 5, 6, 9, 10, 40].map(echoTier)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('breaks ties for the longest word alphabetically', () => {
    expect(longestOf(['tide', 'sand', 'and'])).toBe('sand');
    expect(longestOf([])).toBe('');
  });
  it('writes the same summary from either phone', () => {
    const a = { id: 'a', words: SAM };
    const b = { id: 'b', words: ROBIN };
    expect(summarise(a, b, 'clash')).toEqual(summarise(b, a, 'clash'));
    expect(summarise(a, b, 'clash')).toMatchObject({ winner: 'a', shared: 2, score: { a: 8, b: 7 }, raw: { a: 12, b: 11 } });
    expect(summarise({ id: 'a', words: [] }, { id: 'b', words: [] }, 'echo').winner).toBe('draw');
  });
});

describe('setStanding', () => {
  const won = (by: 'a' | 'b', a = 0, b = 0) => ({ winner: by, score: { a, b } });
  const drawn = (n = 5) => ({ winner: 'draw' as const, score: { a: n, b: n } });
  const stand = (length: 1 | 3, ...boards: Parameters<typeof setStanding>[1]) => setStanding(length, boards, ['a', 'b']);

  it('settles a single pool with its only board', () => {
    expect(stand(1, won('b', 1, 4))).toMatchObject({ decidedAfter: 1, winner: 'b' });
    expect(stand(1, drawn())).toMatchObject({ decidedAfter: 1, winner: 'draw' });
    expect(stand(1)).toMatchObject({ decidedAfter: null, winner: null, complete: 0 });
  });
  it('decides early at 2–0 and ignores the bonus board', () => {
    expect(stand(3, won('a', 9, 1), won('a', 9, 1))).toMatchObject({ decidedAfter: 2, winner: 'a', wins: { a: 2, b: 0 } });
    expect(stand(3, won('a', 9, 1), won('a', 9, 1), won('b', 0, 99))).toMatchObject({
      decidedAfter: 2, winner: 'a', complete: 3, wins: { a: 2, b: 0 }, points: { a: 18, b: 2 },
    });
  });
  it('is not over at 1–0 with a draw while a board remains', () => {
    expect(stand(3, won('a'), drawn())).toMatchObject({ decidedAfter: null, complete: 2 });
  });
  it('breaks equal wins by points, then calls it a draw', () => {
    expect(stand(3, won('a', 9, 1), won('b', 2, 4), drawn())).toMatchObject({ decidedAfter: 3, winner: 'a' });
    expect(stand(3, won('a', 5, 3), won('b', 3, 5), drawn())).toMatchObject({ decidedAfter: 3, winner: 'draw' });
  });
  it('lets wins beat points', () => {
    expect(stand(3, won('a', 2, 1), won('b', 0, 50), won('a', 2, 1)).winner).toBe('a');
  });
  it('only counts an unbroken run of revealed boards', () => {
    expect(stand(3, undefined, won('a'), won('a'))).toMatchObject({ complete: 0, decidedAfter: null });
  });
  it('turns into a stored result once it is decided', () => {
    const set = { length: 1 as const, boards: { '1': summarise({ id: 'a', words: SAM }, { id: 'b', words: ROBIN }, 'clash') } };
    expect(resultOf(standingOf(set, ['a', 'b']), 77)).toEqual({ winner: 'a', wins: { a: 1, b: 0 }, points: { a: 8, b: 7 }, decidedAfter: 1, at: 77 });
    expect(resultOf(standingOf({ length: 3, boards: set.boards }, ['a', 'b']), 77)).toBeNull();
  });
});
