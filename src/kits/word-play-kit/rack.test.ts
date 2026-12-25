import { describe, expect, it } from 'vitest';
import { rackCore, slotMoves } from './rack';

/** A small repeatable sequence of "random" numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const start = () => rackCore.start([...'otters']);

describe('rackCore', () => {
  it('picks in order, ignoring repeats and bad indices', () => {
    let s = rackCore.pick(rackCore.pick(start(), 2), 0);
    expect(s.picked).toEqual([2, 0]);
    for (const i of [2, -1, 6, 1.5]) expect(rackCore.pick(s, i)).toBe(s);
    s = rackCore.pick(s, 5);
    expect(s.picked).toEqual([2, 0, 5]);
  });
  it('unpicks from the middle, backspaces and clears', () => {
    const s = { order: [...'otters'], picked: [2, 0, 5] };
    expect(rackCore.unpick(s, 0).picked).toEqual([2, 5]);
    expect(rackCore.unpick(s, 4)).toBe(s);
    expect(rackCore.backspace(s).picked).toEqual([2, 0]);
    expect(rackCore.clear(s).picked).toEqual([]);
    const empty = start();
    expect(rackCore.backspace(empty)).toBe(empty);
    expect(rackCore.clear(empty)).toBe(empty);
  });
  it('shuffles only unpicked slots and keeps every letter', () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = { order: [...'kelpies'], picked: [6, 1] };
      const next = rackCore.shuffle(s, seeded(seed));
      expect(next.order[6]).toBe('s');
      expect(next.order[1]).toBe('e');
      expect(next.picked).toEqual([6, 1]);
      expect([...next.order].sort()).toEqual([...s.order].sort());
      expect(next.order).not.toEqual(s.order);
    }
  });
  it('gives up quietly when there is nothing to rearrange', () => {
    const twins = { order: ['e', 'e', 'a'], picked: [2] };
    expect(rackCore.shuffle(twins, Math.random)).toBe(twins);
    // A generator that never changes anything stops after its tries.
    let calls = 0;
    const s = start();
    const next = rackCore.shuffle(s, () => {
      calls++;
      return 0.999999;
    });
    expect(next.order).toEqual(s.order);
    expect(calls).toBe(25);
  });
});

describe('slotMoves', () => {
  it('maps each new slot to where its letter was', () => {
    expect(slotMoves([...'abc'], [...'cab'])).toEqual([2, 0, 1]);
    expect(slotMoves([...'otters'], [...'otters'])).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it('leaves twins where they are when it can', () => {
    expect(slotMoves([...'tote'], [...'etot'])).toEqual([3, 0, 1, 2]);
    expect(slotMoves(['e', 'a', 'e'], ['a', 'e', 'e'])).toEqual([1, 0, 2]);
  });
  it('is null for a different set of letters', () => {
    expect(slotMoves([...'abc'], [...'abd'])).toBeNull();
    expect(slotMoves([...'abc'], [...'ab'])).toBeNull();
  });
});
