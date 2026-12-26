import { describe, expect, it } from 'vitest';
import { dealHandful, historyOf, standing, type Dealable, type Memory } from './deal';
import { decided, pickOf, T0 } from './fixtures';

const TODAY = '2026-05-12';
const deck = (n: number): Dealable[] => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, title: `Card ${i}` }));
const deal = (cards: Dealable[], memory: Record<string, Memory> = {}, more: Partial<Parameters<typeof dealHandful>[0]> = {}): string[] =>
  dealHandful({ cards, hidden: new Set(), memory: (c) => memory[c.id], today: TODAY, apart: false, seed: 'seed', ...more }).map((c) => c.id);

describe('dealHandful', () => {
  it('deals eight different cards, the same ones for the same seed', () => {
    const a = deal(deck(40));
    expect(new Set(a).size).toBe(8);
    expect(deal(deck(40))).toEqual(a);
    expect(deal(deck(40), {}, { seed: 'other' })).not.toEqual(a);
    expect(deal(deck(40), {}, { size: 5 })).toHaveLength(5);
  });
  it('never deals hidden or retired cards', () => {
    const cards = deck(10).map((c, i) => ({ ...c, retired: i === 3 }));
    const hand = deal(cards, {}, { hidden: new Set(['c1', 'c2']) });
    expect(hand).toHaveLength(7);
    expect(hand).not.toContain('c1');
    expect(hand).not.toContain('c3');
  });
  it('takes at most two old favourites, and none when switched off', () => {
    const won = Object.fromEntries(['c0', 'c1', 'c2', 'c3'].map((id) => [id, { lastWonDay: '2026-04-20', lastOfferedAt: 1 }]));
    const favs = (ids: string[]): number => ids.filter((id) => won[id]).length;
    expect(favs(deal(deck(30), won))).toBe(2);
    expect(favs(deal(deck(30), won, { favourites: false }))).toBe(0);
  });
  it('offers what has never been offered first', () => {
    const seen = Object.fromEntries(deck(20).slice(0, 12).map((c, i) => [c.id, { lastOfferedAt: 100 + i }]));
    expect(deal(deck(20), seen).every((id) => !seen[id])).toBe(true);
    const nine = deal(deck(20), seen, { size: 9 });
    expect(nine).toContain('c0'); // the one offered longest ago comes next
  });
  it('lets a recent winner rest, and falls back in order when the deck is short', () => {
    const memory: Record<string, Memory> = {
      c0: { lastWonDay: '2026-05-11' }, c1: { lastWonDay: '2026-05-08' },
      c2: { lastWonDay: '2026-04-01' }, c3: { lastWonDay: '2026-04-02' }, c4: { lastWonDay: '2026-04-03' },
    };
    expect(deal(deck(13), memory)).not.toContain('c0');
    const short = deal(deck(7), memory, { size: 6 }); // two others, three favourites, then the oldest rested win
    expect(short).toHaveLength(6);
    expect(short).toContain('c1');
    expect(short).not.toContain('c0');
  });
  it('leaves out what needs one sofa when you are apart, unless too few remain', () => {
    const cards = deck(12).map((c, i) => ({ ...c, apart: i >= 3 }));
    expect(deal(cards, {}, { apart: true }).some((id) => ['c0', 'c1', 'c2'].includes(id))).toBe(false);
    const mostly = deck(12).map((c, i) => ({ ...c, apart: i < 3 }));
    expect(deal(mostly, {}, { apart: true })).toHaveLength(8);
  });
});

describe('memory', () => {
  const day = (ts: number): string => new Date(ts).toISOString().slice(0, 10);
  it('reads wins and offers from the picks, by card and by title', () => {
    const won = decided({ winner: 'o02' }, { titles: ['Tacos', 'Crème'] });
    won.options.o02!.src = 'food-002';
    const h = historyOf([won, pickOf({ id: 'p2', titles: ['tacos', 'Rice', 'Peas'], createdAt: T0 + 5 })], day);
    expect(h.bySrc.get('food-002')).toEqual({ lastWonDay: '2026-05-12', lastOfferedAt: T0 });
    expect(h.byTitle.get('creme')?.lastWonDay).toBe('2026-05-12');
    expect(h.byTitle.get('tacos')).toEqual({ lastOfferedAt: T0 + 5 });
    expect(historyOf([{ ...won, deletedAt: 1 }], day).bySrc.size).toBe(0);
  });
  it('knows resting from favourite at both borders', () => {
    expect(standing({ lastWonDay: '2026-05-07' }, TODAY)).toBe('resting');
    expect(standing({ lastWonDay: '2026-05-06' }, TODAY)).toBe('favourite');
    expect(standing({ lastWonDay: '2026-01-12' }, TODAY)).toBe('favourite');
    expect(standing({ lastWonDay: '2026-01-11' }, TODAY)).toBe('other');
    expect(standing(undefined, TODAY)).toBe('other');
  });
});
