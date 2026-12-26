import { describe, expect, it } from 'vitest';
import { SOLO_BIND_MS } from '../config';
import { A, B, T0 } from './fixtures';
import { canBind, needsVote, resolveTitle, stitch } from './title';
import type { BindInput } from './title';
import type { Pick3 } from './types';

const resolve = (pa: string | null, pb: string | null, ...picks: Pick3[]) => resolveTitle({ pa, pb, picks, fallback: 'The Crab and the Kite' });

describe('the title', () => {
  it('follows the table', () => {
    expect(resolve(null, null)).toEqual({ title: 'The Crab and the Kite', from: 'dice' });
    expect(resolve('Kettle Trouble', null, 'b')).toEqual({ title: 'Kettle Trouble', from: 'only' });
    expect(resolve(null, 'The Soggy Heist')).toEqual({ title: 'The Soggy Heist', from: 'only' });
    expect(resolve('The Soggy Heist', 'soggy heist!')).toEqual({ title: 'The Soggy Heist', from: 'twin' });
    expect(resolve('One', 'Two', 'a', 'a')).toEqual({ title: 'One', from: 'a' });
    expect(resolve('One', 'Two', 'b', 'b')).toEqual({ title: 'Two', from: 'b' });
    expect(resolve('One', 'Two', 'b')).toEqual({ title: 'Two', from: 'b' });
    for (const picks of [['a', 'b'], ['stitch', 'stitch'], ['a', 'stitch'], []] as Pick3[][]) {
      expect(resolve('Ann', 'Tow', ...picks)).toEqual({ title: 'Ann, or Tow', from: 'stitch' });
    }
    expect(stitch('A', 'B')).toBe('A, or B');
  });
  it('does not call two emoji titles twins', () => {
    expect([needsVote({ pa: '🦀', pb: '🪁' }), needsVote({ pa: '🦀', pb: '🦀' }), needsVote({ pa: 'x', pb: null })]).toEqual([true, false, false]);
  });
});

describe('binding', () => {
  const at = (patch: Partial<BindInput> = {}, title: Partial<BindInput['title']> = {}, later = 0) => canBind({
    told: true, toldAt: T0, hasBook: false, drifted: false, hasKeptLine: true, picks: {}, me: A, partner: B, ...patch,
    title: { mineSealed: true, revealed: true, pa: 'One', pb: 'Two', ...title },
  }, T0 + later);

  it('binds together once nothing is left to choose', () => {
    expect(at()).toBeNull();
    expect(at({ picks: { [A]: 'a' } })).toBeNull();
    expect(at({ picks: { [A]: 'a', [B]: 'stitch' } })).toBe('together');
    expect([at({}, { pb: null }), at({}, { pa: 'two' }), at({}, { pa: null, pb: null })]).toEqual(['together', 'together', 'together']);
    expect(at({ picks: { [A]: 'a', [B]: 'b' } }, { revealed: false })).toBeNull();
  });
  it('binds alone from 72 hours on, after my title and my pick', () => {
    const floating = { revealed: false, pb: null };
    expect([at({}, floating, SOLO_BIND_MS - 1), at({}, floating, SOLO_BIND_MS)]).toEqual([null, 'solo']);
    expect(at({}, { ...floating, mineSealed: false }, SOLO_BIND_MS)).toBeNull();
    expect([at({}, {}, SOLO_BIND_MS), at({ picks: { [B]: 'a' } }, {}, SOLO_BIND_MS), at({ picks: { [A]: 'a' } }, {}, SOLO_BIND_MS)]).toEqual([null, null, 'solo']);
  });
  it('never binds an untold, empty, bound or removed yarn', () => {
    const ready = { picks: { [A]: 'a', [B]: 'a' } as const };
    for (const patch of [{ told: false }, { hasKeptLine: false }, { hasBook: true }, { drifted: true }]) expect(at({ ...ready, ...patch }, {}, SOLO_BIND_MS)).toBeNull();
  });
});
