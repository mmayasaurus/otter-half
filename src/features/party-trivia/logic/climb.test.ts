import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { CLIMB } from '../config';
import { identity, step } from '../testing/fixtures';
import { answeredCount, climbPeek, climbReduce, climbStart, climbTurn, passTier, shortCfg, starsFor } from './climb';
import type { ClimbMove, ClimbState } from './types';

let n = 0;
const q = (d: 1 | 2 | 3 = 1): ReturnType<typeof step> => step(`c${n++}`, d);
const begin = (): ClimbState => climbStart(CLIMB, q());
const act = (s: ClimbState, m: ClimbMove): ClimbState => climbReduce(s, m, climbTurn(s)!, identity);
function answer(s: ClimbState, ok: boolean): ClimbState {
  const pick = ok ? s.q.a : (s.q.a + 1) % 4;
  const peek = climbPeek(s, pick);
  return act(s, { t: 'answer', pick, ...(peek.over ? {} : { next: q(peek.nextTier) }) });
}
const play = (s: ClimbState, ...results: boolean[]): ClimbState => results.reduce(answer, s);
const up = (times: number): boolean[] => Array.from({ length: times }, () => true);
const illegal = (run: () => unknown): void => {
  let thrown: unknown;
  try { run(); } catch (error) { thrown = error; }
  expect(isIllegalMove(thrown)).toBe(true);
};

describe('going up', () => {
  it('alternates the answerer on every question', () => {
    let s = begin();
    const who = [s.answerer];
    for (const ok of [true, false, true]) { s = answer(s, ok); who.push(s.answerer); }
    expect(who).toEqual([0, 1, 0, 1]);
  });
  it('climbs a step, passes a ledge and a star, and reaches the light', () => {
    expect(play(begin(), true)).toMatchObject({ step: 2, best: 1, last: { ok: true, event: 'up' } });
    expect(play(begin(), ...up(4))).toMatchObject({ step: 5, ledge: 4, last: { event: 'ledge' } });
    expect(play(begin(), ...up(6)).last!.event).toBe('star');
    const top = play(begin(), ...up(12));
    expect(top).toMatchObject({ phase: 'over', end: 'summit', best: 12, last: { event: 'summit' } });
    expect(climbTurn(top)).toBeNull();
    expect(top.log).toHaveLength(12);
  });
});

describe('ropes', () => {
  it('a miss costs a rope and repeats the step at the same tier', () => {
    const s = begin();
    expect(climbPeek(s, 1)).toEqual({ over: false, nextTier: 1 });
    expect(answer(s, false)).toMatchObject({ step: 1, ropes: 2, best: 0, last: { ok: false, event: 'rope' } });
  });
  it('the last rope returns the team to the ledge once, with one rope, keeping the best height', () => {
    const fell = play(begin(), ...up(6), false, false, false);
    expect(fell).toMatchObject({ step: 5, ropes: 1, best: 6, ledge: 4, safetyUsed: true, phase: 'question', last: { event: 'fall' } });
    const out = play(fell, false);
    expect(out).toMatchObject({ phase: 'over', end: 'ropes', ropes: 0, best: 6, last: { event: 'out' } });
  });
  it('without a ledge the climb is over', () => {
    expect(play(begin(), false, false, false)).toMatchObject({ phase: 'over', end: 'ropes', best: 0 });
  });
});

describe('a hand', () => {
  it('passes the turn to the helper and back', () => {
    const asked = act(begin(), { t: 'ask' });
    expect(asked.phase).toBe('asked');
    expect(climbTurn(asked)).toBe(1);
    const back = act(asked, { t: 'back', note: `  ${'x'.repeat(99)}  ` });
    expect(climbTurn(back)).toBe(0);
    expect(back.note).toEqual({ from: 1, text: 'x'.repeat(80) });
    illegal(() => act(back, { t: 'ask' }));
    expect(answer(back, true)).not.toHaveProperty('note');
  });
  it('half and half hides two wrong options, once per partner', () => {
    const half = act(act(begin(), { t: 'ask' }), { t: 'half' });
    expect(half.hidden).toEqual([1, 2]);
    expect(half.tools).toEqual([{ half: true, swap: true }, { half: false, swap: true }]);
    illegal(() => act(half, { t: 'answer', pick: 1, next: q() }));
    const later = play(half, true, true);
    expect(later.hidden).toEqual([]);
    expect(later.log[0]).toMatchObject({ tool: 'half', by: 0 });
    illegal(() => act(act(later, { t: 'ask' }), { t: 'half' }));
  });
  it('swap seats lets the helper answer this one only', () => {
    const swapped = act(act(begin(), { t: 'ask' }), { t: 'swap' });
    expect(climbTurn(swapped)).toBe(1);
    const next = answer(swapped, true);
    expect(next.log[0]).toMatchObject({ by: 1, tool: 'swap' });
    expect(next.answerer).toBe(1);
    expect(next.tools[1].swap).toBe(false);
  });
});

describe('pass and stop', () => {
  it('a pass voids the question without costing a rope', () => {
    const s = play(begin(), ...up(4));
    expect(passTier(s)).toBe(2);
    const passed = act(s, { t: 'pass', next: q(2) });
    expect(passed).toMatchObject({ step: 5, ropes: 3, t: 6, last: { void: true, event: 'void' } });
    expect(passed.answerer).toBe(1);
    expect(answeredCount(passed)).toBe(4);
    expect(act(act(s, { t: 'ask' }), { t: 'pass', next: q(2) }).phase).toBe('question');
  });
  it('call it here keeps the height', () => {
    expect(act(play(begin(), true, true), { t: 'stop' })).toMatchObject({ phase: 'over', end: 'called', best: 2 });
  });
});

it('refuses what is not allowed', () => {
  const s = begin();
  illegal(() => climbReduce(s, { t: 'answer', pick: 0, next: q() }, 1, identity));
  illegal(() => act(s, { t: 'answer', pick: 4, next: q() }));
  illegal(() => act(s, { t: 'answer', pick: 0.5, next: q() }));
  illegal(() => act(s, { t: 'answer', pick: 0 }));
  illegal(() => act(s, { t: 'pass' }));
  illegal(() => act(s, { t: 'half' }));
  illegal(() => act(act(s, { t: 'ask' }), { t: 'answer', pick: 0, next: q() }));
  illegal(() => climbReduce(act(s, { t: 'stop' }), { t: 'stop' }, 0, identity));
});

it('climbPeek agrees with climbReduce on every step', () => {
  for (const results of [up(12), [true, true, true, true, false, false, false, true, false], [false, false, false]]) {
    let s = begin();
    for (const ok of results) {
      const peek = climbPeek(s, ok ? s.q.a : (s.q.a + 1) % 4);
      s = answer(s, ok);
      expect(s.phase === 'over').toBe(peek.over);
      if (!peek.over) expect(peek.nextTier).toBe(CLIMB.tiers[s.step - 1]);
    }
    expect(s.phase).toBe('over');
  }
});

describe('settings', () => {
  it('stars', () => expect([0, 5, 6, 8, 9, 11, 12].map((b) => starsFor(CLIMB, b))).toEqual([0, 0, 1, 1, 2, 2, 3]));
  it('short climbs', () => {
    expect(shortCfg(5)).toEqual({ steps: 5, ropes: 2, ledges: [], stars: [3, 4, 5], tiers: [1, 1, 2, 2, 3] });
    expect(shortCfg(undefined).steps).toBe(5);
    expect([1, 99].map((r) => shortCfg(r).steps)).toEqual([3, 7]);
    for (let r = 3; r <= 7; r++) expect(shortCfg(r).tiers).toHaveLength(r);
  });
});
