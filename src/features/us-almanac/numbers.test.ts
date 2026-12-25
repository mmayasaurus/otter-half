import { describe, expect, it } from 'vitest';
import { gamesOf, gamesPlayed, labelFor, mergeSources, NUMBER_DEFS, pickTiles, shownNumbers } from './numbers';

const stats = (me: number, partner: number | null, shared: number) => ({ me: { plays: me }, partner: partner === null ? null : { plays: partner }, h2h: { plays: shared } });

describe('our numbers', () => {
  it('lists 27, each once', () => {
    expect(NUMBER_DEFS).toHaveLength(27);
    expect(new Set(NUMBER_DEFS.map((d) => d.key)).size).toBe(27);
  });
  it('takes the larger source and never adds them', () => {
    const v = mergeSources({ messagesSent: 5, ripplesSent: 9 }, { messagesSent: 8, ripplesSent: 2 });
    expect([v.messagesSent, v.ripplesSent, v.firsts]).toEqual([8, 9, 0]);
    expect(mergeSources({ doodles: NaN }, { doodles: -3 }).doodles).toBe(0);
  });
  it('picks eight in order and never a nought', () => {
    const all = Object.fromEntries(NUMBER_DEFS.map((d) => [d.key, 1]));
    expect(pickTiles(all).map((t) => t.key)).toEqual(NUMBER_DEFS.slice(0, 8).map((d) => d.key));
    expect(pickTiles({ giftsGiven: 2, bottlesSent: 1, firsts: 0 }).map((t) => t.key)).toEqual(['bottlesSent', 'giftsGiven']);
    expect(shownNumbers({})).toEqual([]);
  });
  it('is singular at one', () => {
    const memory = NUMBER_DEFS.find((d) => d.key === 'memoriesKept')!;
    expect([labelFor(memory, 1), labelFor(memory, 2)]).toEqual(['memory kept', 'memories kept']);
  });
});

describe('games played', () => {
  it('counts a shared match once and a solo game once', () => {
    expect(gamesOf(stats(3, 3, 3))).toBe(3);
    expect(gamesOf(stats(5, 3, 3))).toBe(5);
    expect(gamesOf(stats(4, 2, 0))).toBe(6);
    expect(gamesOf(stats(4, null, 0))).toBe(4);
  });
  it('never falls below what one phone has seen', () => {
    expect(gamesOf(stats(4, 1, 5))).toBe(4);
  });
  it('sums over every game', () => {
    expect(gamesPlayed([stats(3, 3, 3), stats(1, 0, 0), stats(0, 0, 0)])).toBe(4);
  });
});
