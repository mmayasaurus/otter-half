import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BotSpec } from './types';
import { mask, scrub } from './blind';
import { decide } from './decide';
import { ruleBased } from './strategies/simple';
import { fixtures } from './testing';
import type { PeekMove, PeekState, RollerMove, RollerState } from './testing';
import { flat } from './testkit';

afterEach(() => vi.restoreAllMocks());
const half = () => 0.5;

describe('masking', () => {
  it('hands the strategy its own seat’s view and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const seen: number[] = [];
    const spec: BotSpec<PeekState, PeekMove> = {
      game: fixtures.peek, levels: flat({}),
      strategy: ruleBased((view, legal) => { seen.push(view.secret); return legal[0]!; }),
    };
    decide(spec, { secret: 4, guess: null }, 0, 'surge', 'a');
    decide(spec, { secret: 4, guess: null }, 0, 'surge', 'b');
    decide(spec, { secret: -1, guess: null }, 0, 'surge', 'c');
    expect(seen).toEqual([-1, -1, -1]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('is silent for a proper view and for games without hidden parts', () => {
    expect(mask({ game: fixtures.peek } as never, { secret: -1, guess: null }, 0).leaked).toBe(false);
    expect(mask({ game: fixtures.nim } as never, { pile: 3 }, 0).leaked).toBe(false);
  });
});

describe('seed scrub', () => {
  const spec = { game: fixtures.roller } as BotSpec<RollerState, RollerMove>;
  it('replaces the cursor and nothing else', () => {
    const state: RollerState = { cur: { seed: 'real-seed', n: 7 }, totals: [3, 4], turn: 1, target: 20 };
    const seen: RollerState[] = [];
    const s: BotSpec<RollerState, RollerMove> = {
      ...spec, levels: flat({}), strategy: ruleBased((view, legal) => { seen.push(view); return legal[0]!; }),
    };
    decide(s, state, 1, 'swell', 'x');
    expect(seen[0]!.cur.seed).toMatch(/^tide:[0-9a-f]{8}$/);
    expect(seen[0]!.cur.n).toBe(0);
    expect({ ...seen[0], cur: state.cur }).toEqual(state);
    expect(state.cur).toEqual({ seed: 'real-seed', n: 7 });
  });
  it('finds nested cursors, gives each its own seed, and copies only the paths that lead to one', () => {
    const calm = { a: [1, 2] };
    let k = 0;
    const view = { calm, deep: [{ cur: { seed: 's', n: 0 } }, { cur: { seed: 's', n: 3 } }] };
    const out = scrub({ game: {} } as never, view, () => (++k) / 10);
    expect(out.calm).toBe(calm);
    expect(out.deep[0]!.cur.seed).not.toBe(out.deep[1]!.cur.seed);
    expect(view.deep[1]!.cur).toEqual({ seed: 's', n: 3 });
  });
  it('leaves look-alikes alone', () => {
    const view = { a: { seed: 's', n: 1, more: 1 }, b: { seed: 1, n: 1 }, c: { seed: 's', n: -1 }, d: { seed: 's' }, e: null };
    expect(scrub({ game: {} } as never, view, half)).toBe(view);
  });
  it('uses a game’s own reseed when there is one', () => {
    const own = { ...spec, reseed: (v: RollerState, cur: RollerState['cur']) => ({ ...v, cur, target: 99 }) };
    const out = scrub(own, { cur: { seed: 'r', n: 1 }, totals: [0, 0], turn: 0, target: 20 }, half);
    expect(out.cur).toEqual({ seed: 'tide:80000000', n: 0 });
    expect(out.target).toBe(99);
  });
});
