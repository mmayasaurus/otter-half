import { describe, expect, it } from 'vitest';
import { card, cards, draw, ME, NOW, YOU } from '../testing/cards';
import { DEFAULT_FILTERS, type Idea, type JarFilters } from '../types';
import { canReshake, currentDraw, DAY_MS, drawPhase, drawThree, fits, fitting, moveRank, pairIdOf, toggleRank, type PairView } from './jar';

const F: JarFilters = { ...DEFAULT_FILTERS };
const draw3 = (over: Partial<Parameters<typeof drawThree>[0]> = {}) =>
  drawThree({ filters: F, pile: [], deck: [], myNoes: new Set(), prev: [], seed: 's1', ...over });
const ids = (list: Idea[]) => list.map((c) => c.id);

describe('fits', () => {
  it('matches the length exactly unless any will do', () => {
    expect(fits(card('a', { len: 'evening' }), F)).toBe(true);
    expect(fits(card('a', { len: 'short' }), F)).toBe(false);
    expect(fits(card('a', { len: 'short' }), { ...F, len: 'any' })).toBe(true);
  });
  it('reads cost and energy as "up to"', () => {
    expect(fits(card('a', { cost: 'low' }), F)).toBe(true);
    expect(fits(card('a', { cost: 'splurge' }), F)).toBe(false);
    expect(fits(card('a', { energy: 'medium' }), F)).toBe(true);
    expect(fits(card('a', { energy: 'high' }), F)).toBe(false);
  });
  it('matches the place', () => {
    expect(fits(card('a', { place: 'out' }), { ...F, place: 'home' })).toBe(false);
    expect(fits(card('a', { place: 'out' }), { ...F, place: 'out' })).toBe(true);
  });
  it('keeps apart-only and same-room cards where they work', () => {
    const apartOnly = card('a', { apart: true, sameRoom: false });
    const together = card('b', { apart: false, sameRoom: true });
    expect([fits(apartOnly, F), fits(apartOnly, { ...F, apart: true })]).toEqual([false, true]);
    expect([fits(together, F), fits(together, { ...F, apart: true })]).toEqual([true, false]);
  });
  it('counts what fits in the pile', () => {
    expect(fitting([card('a'), card('b', { len: 'day' })], F)).toBe(1);
  });
});

describe('drawThree', () => {
  it('gives the same three for the same seed', () => {
    const pile = cards(1, 20);
    expect(draw3({ pile })).toEqual(draw3({ pile: [...pile].reverse() }));
    expect(new Set(['s1', 's2', 's3', 's4'].map((seed) => draw3({ pile, seed }).cardIds.join())).size).toBeGreaterThan(1);
  });
  it('draws from the pile first and tops up from the deck', () => {
    const pile = cards(1, 1);
    const deck = cards(10, 20);
    const { cardIds, relaxed } = draw3({ pile, deck });
    expect(cardIds).toHaveLength(3);
    expect(cardIds).toContain('d001');
    expect(relaxed).toEqual([]);
    const full = draw3({ pile: cards(1, 3), deck });
    expect([...full.cardIds].sort()).toEqual(['d001', 'd002', 'd003']);
  });
  it('pools pile and deck when asked to surprise', () => {
    const pile = cards(1, 3);
    const deck = cards(10, 40);
    const drawn = Array.from({ length: 12 }, (_, i) => draw3({ pile, deck, filters: { ...F, pool: 'deck' }, seed: `x${i}` }).cardIds).flat();
    expect(drawn.some((id) => ids(deck).includes(id))).toBe(true);
  });
  it('loosens energy, then cost, then length, then place, and nothing it does not need', () => {
    const strict: JarFilters = { ...F, len: 'short', cost: 'free', energy: 'low', place: 'home' };
    const base = { len: 'short', cost: 'free', energy: 'low', place: 'home' } as const;
    const relaxedFor = (over: Partial<Idea>) => draw3({ filters: strict, pile: cards(1, 3, { ...base, ...over } as never) }).relaxed;
    expect(relaxedFor({})).toEqual([]);
    expect(relaxedFor({ energy: 'high' })).toEqual(['energy']);
    expect(relaxedFor({ cost: 'splurge' })).toEqual(['energy', 'cost']);
    expect(relaxedFor({ len: 'day' })).toEqual(['energy', 'cost', 'len']);
    expect(relaxedFor({ place: 'out' })).toEqual(['energy', 'cost', 'len', 'place']);
  });
  it('skips rungs that change nothing', () => {
    const open: JarFilters = { ...F, energy: 'high', cost: 'splurge', len: 'short' };
    expect(draw3({ filters: open, pile: cards(1, 3, { len: 'day' }) }).relaxed).toEqual(['len']);
  });
  it('never loosens apart', () => {
    const got = draw3({ filters: { ...F, apart: true }, pile: cards(1, 9, { apart: false }), deck: cards(20, 21) });
    expect([...got.cardIds].sort()).toEqual(['d020', 'd021']);
    expect(got.relaxed).not.toContain('apart');
  });
  it('avoids what was seen, and brings it back only when nothing else is left', () => {
    const pile = cards(1, 6);
    expect([...draw3({ pile, prev: ['d001', 'd002', 'd003'] }).cardIds].sort()).toEqual(['d004', 'd005', 'd006']);
    expect(draw3({ pile: cards(1, 4), prev: ['d001', 'd002', 'd003'] }).cardIds).toHaveLength(3);
  });
  it('loosens before it repeats itself', () => {
    const got = draw3({ pile: [...cards(1, 3), ...cards(4, 6, { energy: 'high' })], prev: ['d001', 'd002', 'd003'] });
    expect([...got.cardIds].sort()).toEqual(['d004', 'd005', 'd006']);
    expect(got.relaxed).toEqual(['energy']);
  });
  it('never tops up with something the shaker passed on', () => {
    const got = draw3({ pile: cards(1, 1), deck: cards(2, 4), myNoes: new Set(['d002']) });
    expect([...got.cardIds].sort()).toEqual(['d001', 'd003', 'd004']);
  });
  it('makes do with two, one or none', () => {
    expect(draw3({ pile: cards(1, 1), deck: cards(5, 5) }).cardIds).toHaveLength(2);
    expect(draw3({ deck: cards(5, 5) }).cardIds).toEqual(['d005']);
    expect(draw3().cardIds).toEqual([]);
  });
  it('says nothing about where a card came from by its position', () => {
    const at = new Set(Array.from({ length: 24 }, (_, i) => draw3({ pile: cards(1, 1), deck: cards(5, 30), seed: `p${i}` }).cardIds.indexOf('d001')));
    expect([...at].sort()).toEqual([0, 1, 2]);
  });
});

const pair = (mine?: string[], theirs?: string[], waiting?: PairView['waiting']): PairView => ({
  ...(mine ? { mine: { body: { order: mine } } } : {}), ...(theirs ? { theirs: { body: { order: theirs } } } : {}), ...(waiting ? { waiting } : {}),
});

describe('drawPhase', () => {
  it('is closed first of all', () => {
    expect(drawPhase(draw('a', { closedAt: 1, closedReason: 'reshaken' }), pair(['x'], ['x']), NOW)).toEqual({ phase: 'closed', reason: 'reshaken' });
  });
  it('needs no order for a single slip', () => {
    expect(drawPhase(draw('a', { cardIds: ['x'] }), undefined, NOW)).toMatchObject({ phase: 'picked', cardId: 'x', via: 'only-one' });
  });
  it('picks the best overlap, and says when both put it first', () => {
    expect(drawPhase(draw('a'), pair(['x', 'y', 'z'], ['x', 'z', 'y']), NOW)).toEqual({ phase: 'picked', cardId: 'x', via: 'overlap', bothFirst: true });
    expect(drawPhase(draw('a'), pair(['x', 'y'], ['z', 'y']), NOW)).toEqual({ phase: 'picked', cardId: 'y', via: 'overlap', bothFirst: false });
  });
  it('lets the tide break a tie the same way on both phones', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const mine = drawPhase(draw(`t${i}`), pair(['x', 'y', 'z'], ['y', 'x', 'z']), NOW);
      expect(drawPhase(draw(`t${i}`), pair(['y', 'x', 'z'], ['x', 'y', 'z']), NOW)).toEqual(mine);
      expect(mine).toMatchObject({ phase: 'picked', via: 'tide' });
      if (mine.phase === 'picked') seen.add(mine.cardId);
    }
    expect([...seen].sort()).toEqual(['x', 'y']);
  });
  it('finds no overlap in two lists that share nothing', () => {
    expect(drawPhase(draw('a'), pair(['x'], ['y', 'z']), NOW)).toEqual({ phase: 'no-overlap' });
  });
  it('goes with a solo pick only while the overlap is unknown', () => {
    const solo = { by: YOU, cardId: 'z', at: NOW };
    expect(drawPhase(draw('a', { solo }), pair(['x']), NOW)).toEqual({ phase: 'picked', cardId: 'z', via: 'solo', bothFirst: false, soloBy: YOU });
    expect(drawPhase(draw('a', { solo }), pair(['x', 'y'], ['x']), NOW)).toMatchObject({ cardId: 'x', via: 'overlap' });
  });
  it('expires after a day, unless it came to something', () => {
    expect(drawPhase(draw('a'), undefined, NOW + DAY_MS - 1).phase).toBe('ordering');
    expect(drawPhase(draw('a'), undefined, NOW + DAY_MS).phase).toBe('expired');
    expect(drawPhase(draw('a'), pair(['x'], ['x']), NOW + 9 * DAY_MS).phase).toBe('picked');
  });
  it('knows who has sealed and what it waits for', () => {
    expect(drawPhase(draw('a'), undefined, NOW)).toEqual({ phase: 'ordering', mineSealed: false, theirsSealed: false, waitingOnSync: false });
    expect(drawPhase(draw('a'), { ...pair(['x']), theirs: {}, waiting: 'sync' }, NOW)).toEqual({ phase: 'ordering', mineSealed: true, theirsSealed: true, waitingOnSync: true });
    expect(drawPhase(draw('a'), { mine: { removed: true } }, NOW)).toMatchObject({ mineSealed: false });
  });
});

describe('currentDraw', () => {
  const none = () => undefined;
  it('settles twins on the smallest id and names the others', () => {
    const got = currentDraw([draw('b'), draw('a'), draw('c')], none, NOW);
    expect(got.current?.draw.id).toBe('a');
    expect(got.twins.map((d) => d.id)).toEqual(['b', 'c']);
  });
  it('shows a result for a day, but an open draw comes first', () => {
    const picked = draw('p', { cardIds: ['x'], at: NOW });
    expect(currentDraw([picked], none, NOW + DAY_MS - 1).current?.phase.phase).toBe('picked');
    expect(currentDraw([picked], none, NOW + DAY_MS).current).toBeNull();
    expect(currentDraw([picked, draw('q')], none, NOW).current?.draw.id).toBe('q');
  });
  it('shows the newest of several results and hides replaced ones', () => {
    const a = draw('a', { cardIds: ['x'], at: NOW - 5 });
    const b = draw('b', { cardIds: ['y'], at: NOW });
    expect(currentDraw([a, b], none, NOW).current?.draw.id).toBe('b');
    expect(currentDraw([a, { ...b, closedAt: 1, closedReason: 'replaced' }], none, NOW).current?.draw.id).toBe('a');
    expect(currentDraw([draw('e', { at: NOW - 2 * DAY_MS })], none, NOW)).toMatchObject({ current: null, expired: [{ id: 'e' }] });
  });
  it('allows two reshakes, and none once the other has sealed', () => {
    const of = (shake: 0 | 1 | 2, p?: PairView) => {
      const { current } = currentDraw([draw('a', { shake })], () => p, NOW);
      return current !== null && canReshake(current);
    };
    expect([of(0), of(1), of(2)]).toEqual([true, true, false]);
    expect(of(0, pair(['x']))).toBe(true);
    expect(of(0, { theirs: {}, waiting: 'rule' })).toBe(false);
  });
});

describe('ids and numbering', () => {
  it('keeps short ids and hashes the rest', () => {
    expect(pairIdOf('m3k9x_abc-1')).toBe('m3k9x_abc-1');
    const long = pairIdOf('x'.repeat(60));
    expect(long).toMatch(/^j_[a-z0-9]+$/);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(pairIdOf('.dot')).not.toBe(pairIdOf('.dox'));
  });
  it('gets to the same order by tapping and by moving', () => {
    const tapped = ['z', 'x', 'y'].reduce(toggleRank, [] as string[]);
    const moved = moveRank(moveRank(['x', 'y', 'z'], 'z', -1), 'z', -1);
    expect(tapped).toEqual(moved);
    expect(toggleRank(tapped, 'x')).toEqual(['z', 'y']);
    expect(moveRank(['x'], 'x', 1)).toEqual(['x']);
    expect(moveRank(['x'], ME, 1)).toEqual(['x']);
  });
});
