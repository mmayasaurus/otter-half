import { describe, expect, it } from 'vitest';
import { ARC, depthForSlot, lengthForRounds, nearestLength, prefixLen, slotKind, tideOfferSlot } from './arc';
import { newPlan } from './plan';
import type { Cap, Depth, Length, Plan, Slot } from './plan';

const LENGTHS: Length[] = [2, 3, 5, 8];
const CAPS: Cap[] = [2, 3, 4];
const slot = (depth: Depth): Slot => ({ kind: 'prompt', cardId: `c${depth}`, depth, heat: 0, src: 'pack' });
const plan = (length: Length, cap: Cap | null, depths: Depth[] = []): Plan =>
  ({ ...newPlan('s', length, 'deck', Object.fromEntries(depths.map((d, i) => [i, slot(d)]))), cap });

/** Deals the rest of a session exactly as planned. */
function play(p: Plan): (Depth | 'S')[] {
  const out: (Depth | 'S')[] = [];
  let cur = p;
  for (let i = Object.keys(p.slots).length; i < p.length; i++) {
    const d = depthForSlot(cur, i);
    if (d === 'needs-cap') throw new Error('needs-cap');
    out.push(d);
    if (d !== 'S') cur = { ...cur, slots: { ...cur.slots, [i]: slot(d) } };
  }
  return out;
}

describe('ARC', () => {
  for (const length of LENGTHS) {
    for (const cap of CAPS) {
      it(`${length} cards, limit ${cap}`, () => {
        const row = ARC[length][cap];
        expect(row).toHaveLength(length);
        expect(row[0] === 1 || row[0] === 2).toBe(true);
        const prompts = row.filter((t): t is Depth => t !== 'S');
        for (let i = 1; i < prompts.length; i++) {
          expect(prompts[i]! - prompts[i - 1]!).toBeLessThanOrEqual(1);
          expect(prompts[i] === 4 && prompts[i - 1] === 4).toBe(false);
        }
        expect(Math.max(...prompts)).toBeLessThanOrEqual(cap);
        if (cap < 4) expect(prompts).not.toContain(4);
        expect(row.indexOf('S')).toBe(length === 2 ? -1 : length - 1);
        if (length === 3) expect(Math.max(...prompts)).toBeLessThanOrEqual(3);
        // dealt as planned, the clamp never changes the table
        expect(play(plan(length, cap))).toEqual(row);
      });
    }
  }
  it('reaches Dive only in the longer dives', () => {
    expect(ARC[5][4]).toContain(4);
    expect(ARC[8][4]).toContain(4);
  });
  it('knows the cards that need no pick', () => {
    expect(LENGTHS.map(prefixLen)).toEqual([1, 1, 2, 2]);
  });
  it('knows where the closing card is', () => {
    expect(slotKind(5, 4)).toBe('surfacing');
    expect(slotKind(5, 3)).toBe('prompt');
    expect(slotKind(2, 1)).toBe('prompt');
  });
});

describe('depthForSlot', () => {
  it('waits for the picks past the opening cards', () => {
    expect(depthForSlot(plan(3, null), 0)).toBe(2);
    expect(depthForSlot(plan(3, null, [2]), 1)).toBe('needs-cap');
    expect(depthForSlot(plan(5, null, [1]), 1)).toBe(2);
    expect(depthForSlot(plan(5, null, [1, 2]), 2)).toBe('needs-cap');
    expect(depthForSlot(plan(8, null, [1, 2]), 2)).toBe('needs-cap');
    expect(depthForSlot(plan(2, null, [2]), 1)).toBe('needs-cap');
    expect(depthForSlot(plan(5, null, [1]), 4)).toBe('S');
  });
  it('never drops more than one step after the limit rose', () => {
    expect(play(plan(5, 3, [1, 2]))).toEqual([3, 3, 'S']);
    expect(play(plan(8, 4, [1, 2, 3]))).toEqual([4, 2, 3, 4, 'S']);
    expect(play(plan(8, 3, [1, 2, 1, 2]))).toEqual([3, 2, 3, 'S']);
  });
  it('follows a deal that came out shallower than planned', () => {
    expect(depthForSlot(plan(5, 4, [1, 1]), 2)).toBe(2);
    expect(depthForSlot(plan(5, 4, [1, 2, 2]), 3)).toBe(3);
  });
  it('never puts two Dive cards side by side', () => {
    expect(depthForSlot(plan(5, 4, [1, 2, 4]), 3)).toBe(3);
  });
  it('looks past a slot that was never dealt', () => {
    const p = plan(8, 4, [1, 2, 3]);
    expect(depthForSlot(p, 6)).toBe(4);
  });
});

describe('tideOfferSlot', () => {
  it('appears once, where the limit is first met and more is to come', () => {
    const row = (l: Length) => CAPS.map((c) => tideOfferSlot(l, c));
    expect(row(3)).toEqual([0, null, null]);
    expect(row(5)).toEqual([1, 2, null]);
    expect(row(8)).toEqual([1, 2, null]);
    expect(row(2)).toEqual([null, null, null]);
    expect(tideOfferSlot(5, null)).toBeNull();
  });
});

describe('rounds to length', () => {
  it('maps a Moonpath stage', () => {
    expect([undefined, 1, 2, 3, 4, 5, 6, 7, 12].map(lengthForRounds)).toEqual([2, 2, 2, 3, 3, 5, 5, 8, 8]);
  });
  it('maps a quick start', () => {
    expect([undefined, 3, 5, 8, 1, 99, Number.NaN].map(nearestLength)).toEqual([5, 3, 5, 8, 3, 8, 5]);
  });
});
