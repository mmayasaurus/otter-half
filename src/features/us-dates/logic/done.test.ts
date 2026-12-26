import { describe, expect, it } from 'vitest';
import { draw, ME, NOW, pileCtx, plan, stamp, TODAY, YOU } from '../testing/cards';
import type { Row, ScoutDoc } from '../types';
import { addDays } from './dates';
import {
  backdated, creditedWith, doneState, filterStamps, hubCards, isFirst, isOffFeed, openScouts, passport, rewardsDue, type HubCtx,
} from './done';

const both = { [ME]: NOW, [YOU]: NOW };

describe('stamps', () => {
  it('have one paw print or two', () => {
    expect(doneState(stamp('a'))).toBe('one');
    expect(doneState(stamp('a', { marks: both }))).toBe('both');
  });
  it('are a first when either says so, on round one only', () => {
    expect(isFirst(stamp('a'))).toBe(false);
    expect(isFirst(stamp('a', { firstBy: { [YOU]: true } }))).toBe(true);
    expect(isFirst(stamp('a', { round: 2, firstBy: { [YOU]: true } }))).toBe(false);
  });
  it('stay off the feed when either asked, on the plan or the stamp', () => {
    expect(isOffFeed(stamp('a'), plan('a'))).toBe(false);
    expect(isOffFeed(stamp('a'), plan('a', { offFeed: true }))).toBe(true);
    expect(isOffFeed(stamp('a', { offFeedBy: { [ME]: true } }))).toBe(true);
  });
  it('are backdated after thirty days', () => {
    expect(backdated(addDays(TODAY, -30), TODAY)).toBe(false);
    expect(backdated(addDays(TODAY, -31), TODAY)).toBe(true);
  });
});

describe('rewards', () => {
  const due = (over: Parameters<typeof stamp>[1], credited = {}, now = NOW) =>
    rewardsDue(pileCtx({ done: { a_1: stamp('a', over) } }).done, credited, now).map((d) => d.id);
  it('are due once, when both were there', () => {
    expect(due({})).toEqual([]);
    expect(due({ marks: both })).toEqual(['a_1']);
    expect(due({ marks: both }, { a_1: 5 })).toEqual([]);
    expect(due({ marks: both, removedAt: 1 })).toEqual([]);
  });
  it('are not dug up after two weeks', () => {
    expect(due({ marks: both }, {}, NOW + 14 * 86_400_000 - 1)).toEqual(['a_1']);
    expect(due({ marks: both }, {}, NOW + 14 * 86_400_000)).toEqual([]);
  });
  it('remember the newest hundred', () => {
    const many = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`s${i}`, i]));
    const next = creditedWith(many, ['new'], 1000);
    expect(Object.keys(next)).toHaveLength(100);
    expect(next.new).toBe(1000);
    expect('s0' in next).toBe(false);
  });
});

describe('passport', () => {
  const book = passport(pileCtx({
    done: {
      a_1: stamp('a', { day: '2026-05-01', cat: 'food' }), b_1: stamp('b', { day: '2026-06-01', cat: 'food', firstBy: { [ME]: true } }),
      c_1: stamp('c', { day: '2026-04-01', cat: 'talk' }), d_1: stamp('d', { removedAt: 1 }),
    },
  }).done);
  it('orders by day and counts kinds and firsts', () => {
    expect(book.stamps.map((s) => s.id)).toEqual(['b_1', 'a_1', 'c_1']);
    expect(book).toMatchObject({ firsts: 1, kinds: 2, counts: { food: 2, talk: 1 } });
  });
  it('filters', () => {
    expect(filterStamps(book.stamps, 'firsts').map((s) => s.id)).toEqual(['b_1']);
    expect(filterStamps(book.stamps, 'food')).toHaveLength(2);
    expect(filterStamps(book.stamps, 'all')).toHaveLength(3);
  });
});

describe('hubCards', () => {
  const scout = (id: string, over: Partial<ScoutDoc> = {}): Row<ScoutDoc> => ({ id, v: 1, by: YOU, ids: ['q1', 'q2'], at: NOW, ...over });
  const ctx = (over: Partial<HubCtx>): HubCtx => ({ pile: pileCtx(), today: TODAY, me: ME, partner: YOU, current: null, scouts: [], queue: ['q1', 'q2', 'q3'], ...over });
  const picked: HubCtx['current'] = { draw: draw('j'), phase: { phase: 'picked', cardId: 'x', via: 'overlap', bothFirst: true } };
  it('puts everything in order of priority', () => {
    const pile = pileCtx({
      plans: { h_1: plan('h', { day: addDays(TODAY, -1) }), t_1: plan('t', { day: TODAY }) },
      done: { p_1: stamp('p', { marks: { [YOU]: NOW } }) },
    });
    expect(hubCards(ctx({ pile, current: picked, scouts: [scout('s')] })).map((c) => c.kind)).toEqual(['picked', 'paw', 'happened', 'tonight', 'scout']);
  });
  it('asks for my order until I have sealed it', () => {
    const ordering = (mineSealed: boolean): HubCtx['current'] => ({ draw: draw('j'), phase: { phase: 'ordering', mineSealed, theirsSealed: false, waitingOnSync: false } });
    expect(hubCards(ctx({ current: ordering(false) })).map((c) => c.kind)).toEqual(['order']);
    expect(hubCards(ctx({ current: ordering(true) }))).toEqual([]);
  });
  it('lets the jar rest once its pick is planned or stamped', () => {
    expect(hubCards(ctx({ current: picked, pile: pileCtx({ plans: { x_1: plan('x', { day: addDays(TODAY, 3) }) } }) }))).toEqual([]);
    const stamped = pileCtx({ plans: { x_1: plan('x', { at: NOW + 5 }) }, done: { x_1: stamp('x', { marks: both }) } });
    expect(hubCards(ctx({ current: picked, pile: stamped }))).toEqual([]);
    expect(hubCards(ctx({ current: { draw: draw('j'), phase: { phase: 'no-overlap' } } })).map((c) => c.kind)).toEqual(['no-overlap']);
  });
  it('mentions neither my own stamp nor my own shortlist', () => {
    expect(hubCards(ctx({ pile: pileCtx({ done: { p_1: stamp('p') } }), scouts: [scout('s', { by: ME })] }))).toEqual([]);
  });
  it('closes a shortlist when all of it is decided', () => {
    expect(openScouts([scout('a'), scout('b', { ids: ['z'] }), scout('c', { at: NOW + 1, ids: ['z', 'q3'] })], ME, ['q1', 'q3']).map((s) => [s.id, s.open]))
      .toEqual([['c', ['q3']], ['a', ['q1']]]);
  });
});
