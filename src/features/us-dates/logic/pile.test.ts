import { describe, expect, it } from 'vitest';
import { card, custom, pileCtx, plan, stamp, TODAY } from '../testing/cards';
import { addDays, comingWeekendDay, daysBetween, inkedDay, isDay } from './dates';
import { comingUp, ideaState, inPile, nextRound, openPlan, pileEntries, planIdFor, roundsDone, sortPile, tuckedIds } from './pile';

describe('days', () => {
  it('counts across months, years and clock changes', () => {
    expect(daysBetween('2026-02-27', '2026-03-01')).toBe(2);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-02-28')).toBe(true);
    expect(inkedDay('2026-06-12')).toBe('12 · 06 · 26');
  });
  it('offers a weekend day that is neither today nor tomorrow', () => {
    expect(comingWeekendDay('2026-06-12')).toBe('2026-06-14'); // Friday: Saturday is Tomorrow already
    expect(comingWeekendDay('2026-06-13')).toBe('2026-06-20');
    expect(comingWeekendDay('2026-06-15')).toBe('2026-06-20');
  });
});

describe('the pile', () => {
  it('holds matches, own ideas and what the jar brought', () => {
    const ctx = pileCtx({
      matches: ['d001'], matchedAt: { d001: 100 }, custom: { c_a: custom({ at: 300 }), c_b: custom({ deletedAt: 9 }) },
      pile: { d009: { added: 'jar', addedAt: 200 }, d010: { rounds: 2 } },
    });
    expect(pileEntries(ctx)).toEqual([
      { cardId: 'c_a', source: 'ours', since: 300 }, { cardId: 'd009', source: 'jar', since: 200 }, { cardId: 'd001', source: 'match', since: 100 },
    ]);
    expect(inPile('c_b', ctx)).toBe(false);
    expect(inPile('d010', ctx)).toBe(false);
  });
  it('lets tucked cards out and lists them apart', () => {
    const ctx = pileCtx({ matches: ['d001', 'd002'], pile: { d001: { tucked: true, tuckedAt: 4 }, d050: { tucked: true } } });
    expect(pileEntries(ctx).map((e) => e.cardId)).toEqual(['d002']);
    expect(tuckedIds(ctx)).toEqual(['d001']);
  });
  it('drops a card when it is stamped and takes it back for another round', () => {
    const done = { d001_1: stamp('d001') };
    expect(inPile('d001', pileCtx({ matches: ['d001'], done }))).toBe(false);
    const again = pileCtx({ matches: ['d001'], matchedAt: { d001: 1 }, done, pile: { d001: { rounds: 2, againAt: 77 } } });
    expect(pileEntries(again)).toEqual([{ cardId: 'd001', source: 'match', since: 77 }]);
  });
  it('does not count a removed stamp', () => {
    const ctx = pileCtx({ matches: ['d001'], done: { d001_1: stamp('d001', { removedAt: 5 }) } });
    expect(roundsDone('d001', ctx.done)).toBe(0);
    expect(inPile('d001', ctx)).toBe(true);
  });
  it('sorts by length and by cost, newest first within', () => {
    const rows = [card('a', { len: 'day', cost: 'low' }), card('b', { len: 'short', cost: 'splurge' }), card('c', { len: 'short' })].map((c) => ({ card: c }));
    const ids = (r: typeof rows) => r.map((x) => x.card.id).join('');
    expect(ids(sortPile(rows, 'newest'))).toBe('abc');
    expect(ids(sortPile(rows, 'shortest'))).toBe('bca');
    expect(ids(sortPile(rows, 'free'))).toBe('cab');
  });
});

describe('rounds and plan ids', () => {
  it('move on with every stamp, and reuse a removed round', () => {
    expect(planIdFor('d014', pileCtx().done)).toBe('d014_1');
    const once = pileCtx({ done: { d014_1: stamp('d014') } }).done;
    expect(nextRound('d014', once)).toBe(2);
    expect(planIdFor('d014', once)).toBe('d014_2');
    expect(planIdFor('d014', new Map(once))).toBe('d014_2'); // the other phone, same snapshot
    expect(planIdFor('d014', pileCtx({ done: { d014_1: stamp('d014', { removedAt: 1 }) } }).done)).toBe('d014_1');
  });
});

describe('ideaState', () => {
  const state = (p: Parameters<typeof pileCtx>[0]): string => ideaState('d001', pileCtx({ matches: ['d001'], ...p }), TODAY);
  const on = (day: string, over = {}) => ({ d001_1: plan('d001', { day, ...over }) });
  it('goes through its states in order', () => {
    expect(state({})).toBe('in-pile');
    expect(state({ matches: [] })).toBe('not-in-pile');
    expect(state({ plans: on(TODAY) })).toBe('pencilled');
    expect(state({ plans: on(addDays(TODAY, 3)) })).toBe('pencilled');
    expect(state({ plans: on(TODAY), pile: { d001: { tucked: true } } })).toBe('tucked');
    expect(state({ plans: on(TODAY, { cancelledAt: 1 }) })).toBe('in-pile');
    expect(state({ done: { d001_1: stamp('d001') } })).toBe('done');
    expect(state({ matches: [], done: { d001_1: stamp('d001') } })).toBe('done');
    expect(state({ done: { d001_1: stamp('d001') }, pile: { d001: { rounds: 2 } } })).toBe('in-pile');
  });
  it('asks from the day after until two weeks later, then never again', () => {
    expect(state({ plans: on(addDays(TODAY, -1)) })).toBe('did-it-happen');
    expect(state({ plans: on(addDays(TODAY, -14)) })).toBe('did-it-happen');
    expect(state({ plans: on(addDays(TODAY, -15)) })).toBe('in-pile');
  });
  it('knows no plan where only a direct stamp made one', () => {
    expect(openPlan('d001', pileCtx({ plans: { d001_1: plan('d001') } }))).toBeNull();
  });
  it('lists what is ahead, soonest first', () => {
    const ctx = pileCtx({
      plans: {
        d001_1: plan('d001', { day: addDays(TODAY, 5) }), d002_1: plan('d002', { day: TODAY }), d003_1: plan('d003', { day: addDays(TODAY, -1) }),
        d004_1: plan('d004', { day: TODAY, cancelledAt: 3 }), d005_1: plan('d005', { day: TODAY }),
      },
      done: { d005_1: stamp('d005') },
    });
    expect(comingUp(ctx, TODAY).map((p) => p.id)).toEqual(['d002_1', 'd001_1']);
  });
});
