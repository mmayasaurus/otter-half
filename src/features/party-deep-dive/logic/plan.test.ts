import { describe, expect, it } from 'vitest';
import { isDrifted, isQuiet, needsKeep, newPlan, nextWildDue, pickOurs, strandedSlots, unopenedPair, wildcardDue, withSlot } from './plan';
import type { Depth, Plan, Slot } from './plan';

const slot = (cardId: string, depth: Depth = 2, more: Partial<Slot> = {}): Slot => ({ kind: 'prompt', cardId, depth, heat: 0, src: 'pack', ...more });
const base: Plan = { ...newPlan('s1', 5, 'deck', { 0: slot('a', 1), 1: slot('b') }), cap: 3 };
const typed = (c: string) => ({ k: 'typed' as const, c });

describe('withSlot', () => {
  it('adds one slot and leaves the rest alone', () => {
    const next = withSlot(base, 2, slot('c', 3));
    expect(Object.keys(next.slots)).toEqual(['0', '1', '2']);
    expect(base.slots[2]).toBeUndefined();
  });
});

describe('isDrifted', () => {
  it('is false for an ordinary slot, sealed or not', () => {
    expect(isDrifted(base, 0, undefined, undefined)).toBe(false);
    expect(isDrifted(base, 0, typed('a'), undefined)).toBe(false);
    expect(isDrifted(base, 0, typed('a'), typed('a'))).toBe(false);
  });
  it('follows the flag', () => {
    expect(isDrifted(withSlot(base, 0, slot('a', 1, { drifted: true })), 0, undefined, undefined)).toBe(true);
  });
  it('follows a skip once both are in', () => {
    expect(isDrifted(base, 0, null, undefined)).toBe(false);
    expect(isDrifted(base, 0, null, typed('a'))).toBe(true);
    expect(isDrifted(base, 0, typed('a'), null)).toBe(true);
  });
  it('sees the swap race', () => {
    expect(isDrifted(base, 0, typed('a'), typed('z'))).toBe(true);
    expect(isDrifted(base, 0, typed('z'), typed('z'))).toBe(true);
  });
  it('surfacing now lets every open prompt go, not the revealed ones or the closing card', () => {
    const p: Plan = { ...base, surfaceNow: true };
    expect(isDrifted(p, 0, typed('a'), typed('a'))).toBe(false);
    expect(isDrifted(p, 1, typed('b'), undefined)).toBe(true);
    expect(isDrifted(p, 3, undefined, undefined)).toBe(true);
    expect(isDrifted(p, 4, undefined, undefined)).toBe(false);
  });
});

describe('strandedSlots', () => {
  it('finds my answers whose card was swapped away, once', () => {
    expect(strandedSlots(base, { 0: typed('a'), 1: typed('old') })).toEqual([1]);
    expect(strandedSlots(withSlot(base, 1, slot('b', 2, { drifted: true })), { 1: typed('old') })).toEqual([]);
  });
  it('leaves skips and slots nobody has dealt here alone', () => {
    expect(strandedSlots(base, { 0: null, 2: typed('c') })).toEqual([]);
  });
});

describe('unopenedPair', () => {
  const both = ['s1.0.me', 's1.0.you'];
  it('sees a pair I have not looked at', () => {
    expect(unopenedPair(base, 'me', both)).toBe(true);
  });
  it('is not held up by one answer, another dive, or cards I am done with', () => {
    expect(unopenedPair(base, 'me', ['s1.0.me', 's1.1.you'])).toBe(false);
    expect(unopenedPair(base, 'me', ['s2.0.me', 's2.0.you'])).toBe(false);
    expect(unopenedPair({ ...base, seen: { me: { 0: true } } }, 'me', both)).toBe(false);
    expect(unopenedPair({ ...base, seen: { you: { 0: true } } }, 'me', both)).toBe(true);
    expect(unopenedPair(withSlot(base, 0, slot('a', 1, { drifted: true })), 'me', both)).toBe(false);
  });
});

describe('isQuiet and needsKeep', () => {
  it('turns on with a dealt Dive or Warm card only', () => {
    expect(isQuiet(undefined)).toBe(false);
    const picked: Plan = { ...base, cap: 4 };
    expect(isQuiet(picked)).toBe(false);
    expect(isQuiet(withSlot(base, 3, slot('d', 4)))).toBe(true);
    expect(isQuiet(withSlot(base, 3, slot('w', 1, { heat: 2 })))).toBe(true);
  });
  it('asks for a keep on the same cards', () => {
    expect(needsKeep({ depth: 3, heat: 1 })).toBe(false);
    expect(needsKeep({ depth: 4, heat: 0 })).toBe(true);
    expect(needsKeep({ depth: 1, heat: 2 })).toBe(true);
  });
});

describe('wildcardDue', () => {
  const due = { since: 7, due: 7 };
  it('places one when everything fits', () => expect(wildcardDue(base, 2, 3, due)).toBe(true));
  it('waits for the counter', () => {
    expect(wildcardDue(base, 2, 3, { since: 6, due: 7 })).toBe(false);
    expect(wildcardDue(base, 2, 3, undefined)).toBe(false);
  });
  it('never opens a dive', () => expect(wildcardDue(newPlan('s', 5, 'deck'), 0, 1, due)).toBe(false));
  it('never goes before the closing card', () => expect(wildcardDue(base, 4, 1, due)).toBe(false));
  it('stays away from Dive cards, before and after', () => {
    expect(wildcardDue(base, 2, 4, due)).toBe(false);
    expect(wildcardDue(withSlot(base, 1, slot('d', 4)), 2, 3, due)).toBe(false);
  });
  it('comes once per session', () => {
    expect(wildcardDue(withSlot(base, 1, slot('b', 2, { inter: { cardId: 'wild-1' } })), 2, 3, due)).toBe(false);
  });
  it('leaves a Moonpath stage alone', () => {
    expect(wildcardDue({ ...newPlan('s', 2, 'deck', { 0: slot('a') }), cap: 3 }, 1, 3, due)).toBe(false);
  });
  it('draws the next gap from the session', () => {
    for (let i = 0; i < 40; i++) {
      const n = nextWildDue(`s${i}`, 2);
      expect(n).toBeGreaterThanOrEqual(6);
      expect(n).toBeLessThanOrEqual(8);
      expect(n).toBe(nextWildDue(`s${i}`, 2));
    }
  });
});

describe('pickOurs', () => {
  const pool: { id: string; depth: Depth }[] = [{ id: 'w1', depth: 2 }, { id: 'w2', depth: 2 }, { id: 's1', depth: 3 }, { id: 'p1', depth: 1 }];
  const none = new Map<string, number>();
  const empty = newPlan('sess', 5, 'ours');
  it('prefers the exact depth, then the deepest below', () => {
    expect(pickOurs(pool, empty, 3, none)).toBe('s1');
    expect(['w1', 'w2']).toContain(pickOurs(pool, empty, 2, none));
    expect(['w1', 'w2']).toContain(pickOurs(pool.filter((c) => c.depth !== 3), empty, 3, none));
  });
  it('never repeats inside a session and never goes deeper', () => {
    expect(pickOurs(pool, withSlot(empty, 0, slot('p1', 1)), 1, none)).toBeNull();
    expect(pickOurs([{ id: 'x', depth: 4 }], empty, 3, none)).toBeNull();
  });
  it('takes the one answered longest ago, never answered first', () => {
    expect(pickOurs(pool, empty, 2, new Map([['w1', 50], ['w2', 10]]))).toBe('w2');
    expect(pickOurs(pool, empty, 2, new Map([['w2', 10]]))).toBe('w1');
  });
  it('breaks ties the same way on both phones', () => {
    expect(pickOurs(pool, empty, 2, none)).toBe(pickOurs([...pool].reverse(), empty, 2, none));
  });
});
