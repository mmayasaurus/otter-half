import { describe, expect, it } from 'vitest';
import { partnerTask, tradeEach, tradeRid, tradeSlots, tradeSummary, tradeView } from './trade';
import type { GlyphRound, Outcome, ShelfRow } from './types';

const set = { each: 2 as const, status: 'open' as 'open' | 'done' };
const glyph = (maker: string, slot: number, outcome: Outcome | null = null, more: Partial<GlyphRound> = {}): GlyphRound => ({
  id: `${maker}${slot}`, makerId: maker, guesserId: maker === 'a' ? 'b' : 'a', iMade: maker === 'a', status: outcome ? 'finished' : 'active',
  moveCount: 0, startedAt: slot, updatedAt: slot, finishedAt: null, pending: false,
  config: { rid: tradeRid('s', maker, slot), set: 's', slot } as GlyphRound['config'],
  state: { outcome, points: outcome === 'solved' ? 2 : 0 } as GlyphRound['state'], ...more,
});
const slotsOf = (rounds: GlyphRound[], entries: ShelfRow[] = []) => tradeSlots('s', set, rounds, entries, ['a', 'b']);
const viewOf = (rounds: GlyphRound[], status: 'open' | 'done' = 'open') => tradeView({ status }, slotsOf(rounds).slots, 'a');

it('tradeEach', () => expect([undefined, 1, 2, 3, 4, 9].map(tradeEach)).toEqual([2, 1, 1, 2, 2, 3]));

describe('tradeView', () => {
  it('makes first, then guesses what is there, then waits', () => {
    expect(viewOf([])).toEqual({ view: 'make', slot: 1 });
    expect(viewOf([glyph('a', 1), glyph('b', 1)])).toEqual({ view: 'make', slot: 2 });
    expect(viewOf([glyph('a', 1), glyph('a', 2)])).toEqual({ view: 'wait' });
    expect(viewOf([glyph('a', 1), glyph('a', 2), glyph('b', 2), glyph('b', 1)])).toEqual({ view: 'guess', slot: 1, id: 'b1' });
    expect(viewOf([glyph('a', 1), glyph('a', 2), glyph('b', 1, 'solved')])).toEqual({ view: 'wait' });
  });
  it('sums up when every slot has an outcome, dropped ones too, or when it was ended early', () => {
    const all = [glyph('a', 1, 'solved'), glyph('a', 2, 'missed'), glyph('b', 1, 'dropped'), glyph('b', 2, 'stumped')];
    expect(viewOf(all)).toEqual({ view: 'summary' });
    expect(viewOf([], 'done')).toEqual({ view: 'summary' });
  });
  it('fills a free lower slot first', () => expect(viewOf([glyph('a', 2)])).toEqual({ view: 'make', slot: 1 }));
});

describe('tradeSlots', () => {
  it('keeps the older of two matches for one slot', () => {
    const { slots, extra } = slotsOf([glyph('a', 1, null, { id: 'late', startedAt: 9 }), glyph('a', 1, null, { id: 'early' }), glyph('a', 1, null, { id: 'early2' })]);
    expect(slots[0]!.id).toBe('early');
    expect(extra.map((r) => r.id)).toEqual(['early2', 'late']);
  });
  it('ignores other trades and called-off matches, and falls back to the shelf', () => {
    const e = { id: 'old', set: 's', maker: 'b', outcome: 'solved', points: 3, at: 1 } as ShelfRow;
    const { slots } = slotsOf([glyph('a', 1, null, { status: 'abandoned' }), glyph('a', 2, null, { config: { set: 'x', slot: 2 } as GlyphRound['config'] })], [e]);
    expect(slots.map((s) => s.id)).toEqual([undefined, undefined, 'old', undefined]);
  });
});

it('tells what the other is busy with', () => {
  expect(partnerTask(slotsOf([glyph('b', 1)]).slots, 'a')).toBe('making');
  expect(partnerTask(slotsOf([glyph('b', 1), glyph('b', 2), glyph('a', 1)]).slots, 'a')).toBe('guessing');
  expect(partnerTask(slotsOf([glyph('b', 1), glyph('b', 2), glyph('a', 1, 'solved'), glyph('a', 2, 'missed')]).slots, 'a')).toBe('done');
});

describe('tradeSummary', () => {
  it('leaves dropped and unreached glyphs out', () => {
    expect(tradeSummary(slotsOf([glyph('a', 1, 'solved'), glyph('a', 2, 'dropped'), glyph('b', 1, 'solved'), glyph('b', 2)]).slots))
      .toEqual({ solved: 2, of: 2, points: 4, stars: 2, line: 'Solved 2 of 2 in Otterglyphs' });
    expect(tradeSummary(slotsOf([glyph('a', 1, 'solved'), glyph('b', 1, 'missed')]).slots)).toMatchObject({ stars: 1, line: 'Solved 1 of 2 in Otterglyphs' });
    expect(tradeSummary(slotsOf([glyph('a', 1, 'missed')]).slots).stars).toBe(0);
    expect(tradeSummary(slotsOf([glyph('a', 1, 'dropped')]).slots)).toMatchObject({ of: 0, stars: 0, line: 'Traded emoji in Otterglyphs' });
  });
});
