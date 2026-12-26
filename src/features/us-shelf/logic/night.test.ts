import { describe, expect, it } from 'vitest';
import { keysBetween } from '@/kits/us-plan-kit';
import { ALEX, BOTH, SAM, T0, item, night } from '../testing/make';
import { LIVE_MS, currentNight, superseded } from './live';
import { dealPool, fitting, myOrder, nextPrev, nightPhase, surpriseOrder, tidePick } from './night';

const keys = keysBetween(null, null, 20);
const shelf = keys.map((pos, n) => item(`i${String(n).padStart(2, '0')}`, { pos, kind: n % 5 === 4 ? 'book' : 'film' }));

describe('dealPool', () => {
  it('deals ten and two wildcards, the same for the same round', () => {
    const pool = dealPool(shelf, BOTH, { kind: 'any' }, 'n1');
    expect(pool).toHaveLength(12);
    expect(new Set(pool).size).toBe(12);
    expect(pool.slice(0, 10)).toEqual(shelf.slice(0, 10).map((i) => i.id));
    expect(dealPool([...shelf].reverse(), BOTH, { kind: 'any' }, 'n1')).toEqual(pool);
    expect(dealPool(shelf.slice(0, 11), BOTH, { kind: 'any' }, 'n1')).toHaveLength(11);
    expect(dealPool(shelf.slice(0, 7), BOTH, { kind: 'any' }, 'n1')).toHaveLength(7);
  });
  it('puts keen things first, both before one', () => {
    const list = shelf.map((i) => (i.id === 'i15' ? { ...i, keen: { [ALEX]: 1, [SAM]: 1 } } : i.id === 'i12' ? { ...i, keen: { [SAM]: 1 } } : i));
    expect(dealPool(list, BOTH, { kind: 'any' }, 'n1').slice(0, 3)).toEqual(['i15', 'i12', 'i00']);
  });
  it('respects kind and mood', () => {
    expect(fitting(shelf, BOTH, { kind: 'book' }).map((i) => i.id)).toEqual(['i04', 'i09', 'i14', 'i19']);
    const cozy = shelf.map((i) => (i.id === 'i04' || i.id === 'i05' ? { ...i, moods: { cozy: true as const } } : i));
    expect(fitting(cozy, BOTH, { kind: 'any', mood: 'cozy' }).map((i) => i.id)).toEqual(['i04', 'i05']);
    expect(fitting(cozy, BOTH, { kind: 'book', mood: 'cozy' }).map((i) => i.id)).toEqual(['i04']);
  });
  it('leaves out what was just dealt, unless too little is left', () => {
    const few = shelf.slice(0, 5);
    expect(dealPool(few, BOTH, { kind: 'any', prev: ['i00', 'i01'] }, 'n1')).toEqual(['i02', 'i03', 'i04']);
    expect(dealPool(few, BOTH, { kind: 'any', prev: ['i00', 'i01', 'i02', 'i03'] }, 'n1')).toHaveLength(5);
  });
  it('never deals personal, started or finished things', () => {
    const d = '2026-12-01';
    const odd = [item('mine', { who: ALEX }), item('going', { state: 'going' }), item('done', { state: 'done' }), item('halves', { doneBy: { [ALEX]: d, [SAM]: d } }), item('ok')];
    expect(dealPool(odd, BOTH, { kind: 'any' }, 'n1')).toEqual(['ok']);
  });
});

describe('the round', () => {
  it('is the smallest open id, else the last one decided', () => {
    const list = [night('c'), night('b'), night('a', { pick: 'x', pickedAt: T0 + 1 })];
    expect(currentNight(list, T0)?.id).toBe('b');
    expect(superseded(list, T0)).toEqual(['c']);
    const decided = [night('a', { pick: 'x', pickedAt: T0 + 1 }), night('d', { pick: 'y', pickedAt: T0 + 9 })];
    expect(currentNight(decided, T0 + 10)?.id).toBe('d');
    expect(currentNight([night('a', { closedAt: T0, reason: 'put-back' }), night('b', { closedAt: T0, reason: 'redealt' })], T0)).toBeNull();
    expect(currentNight([], T0)).toBeNull();
  });
  it('is over after eighteen hours', () => {
    expect(currentNight([night('a')], T0 + LIVE_MS - 1)?.id).toBe('a');
    expect(currentNight([night('a')], T0 + LIVE_MS)).toBeNull();
  });
  it('shuffles for each of you and drops what has left the shelf', () => {
    const n = night('n1', { pool: shelf.slice(0, 12).map((i) => i.id) });
    const mine = myOrder(n, ALEX, shelf, BOTH);
    expect([...mine].sort()).toEqual(n.pool);
    expect(myOrder(n, ALEX, shelf, BOTH)).toEqual(mine);
    expect(myOrder(n, SAM, shelf, BOTH)).not.toEqual(mine);
    expect(myOrder(n, ALEX, shelf.slice(1), BOTH)).toEqual(mine.filter((id) => id !== 'i00'));
  });
  it('remembers at most 36 dealt cards', () => {
    const prev = Array.from({ length: 30 }, (_, i) => `p${i}`);
    const next = nextPrev({ prev, pool: shelf.slice(0, 12).map((i) => i.id) });
    expect(next).toHaveLength(36);
    expect(next.at(-1)).toBe('i11');
  });
});

describe('nightPhase', () => {
  const n = {};
  const ui = { thatllDo: false, settled: false };
  const m = (matches: string[], queue: string[], bothDone = false) => ({ matches, queue, bothDone });
  it('follows the table, row by row', () => {
    expect(nightPhase(null, m(['x'], []), ui)).toBe('setup');
    expect(nightPhase({ pick: 'x' }, m(['x'], ['y']), ui)).toBe('picked');
    expect(nightPhase(n, m(['x'], []), ui)).toBe('overlap');
    expect(nightPhase(n, m(['x'], ['y']), { ...ui, thatllDo: true })).toBe('overlap');
    expect(nightPhase(n, m(['x'], ['y']), ui)).toBe('swiping');
    expect(nightPhase(n, m([], ['y']), { thatllDo: true, settled: true })).toBe('swiping');
    expect(nightPhase(n, m([], [], true), { ...ui, settled: true })).toBe('no-overlap');
    expect(nightPhase(n, m([], []), { ...ui, settled: true })).toBe('mine-in');
  });
  it('waits a moment before it says there was no overlap', () => {
    expect(nightPhase(n, m([], [], true), ui)).toBe('mine-in');
    expect(nightPhase(n, m(['x'], [], true), { ...ui, settled: true })).toBe('overlap');
  });
});

describe('leaving it to the tide', () => {
  const keen = { [ALEX]: 1, [SAM]: 1 };
  const list = ['a', 'b', 'c', 'd', 'e'].map((id) => item(id, { keen }));
  it('looks outside the handful first, three at most, the same on both phones', () => {
    const n = night('n1', { pool: ['a', 'b', 'c', 'd'] });
    const order = surpriseOrder(list, BOTH, n);
    expect(order).toHaveLength(3);
    expect(order[0]).toBe('e');
    expect(surpriseOrder([...list].reverse(), BOTH, n)).toEqual(order);
    expect(surpriseOrder([item('a', { keen: { [ALEX]: 1 } }), item('b', { keen, state: 'going' })], BOTH, n)).toEqual([]);
  });
  it('picks the same overlap whatever order the phones hold them in', () => {
    expect(tidePick('n1', ['a', 'b', 'c'])).toBe(tidePick('n1', ['c', 'a', 'b']));
    expect(tidePick('n1', [])).toBeUndefined();
  });
});
