import { describe, expect, it } from 'vitest';
import type { Ask, PullModel } from '../script';
import { FRAY } from '../types';
import type { PullState } from '../types';
import { A, B, CAST, SOLO } from '../testkit';
import {
  BAR, COUNTDOWN_MS, answerHolds, canSwap, endOf, endProgress, fill, finishStep, frayFinishes, freshPull, heaveLine, holdingOption, lateEnd, lateStep,
  picksAt, pullers, slipLine, stepOpen, swapEnds, takeEnd,
} from './pull';

const FREE = { fixedSeats: false };
const fresh = (): PullState => freshPull('p', FREE, CAST);
const step = (p: PullState, end: 0 | 1, me: string, n: number, total = 2): PullState => finishStep(p, end, { me, step: n, picks: [], total, at: 50 })!;
const both = (): PullState => takeEnd(takeEnd(fresh(), 1, A)!, 0, B)!;

describe('taking an end', () => {
  it('gives the first tap the end and the other partner the free one', () => {
    const p = takeEnd(fresh(), 1, A)!;
    expect(endOf(p, A)).toBe(1);
    expect(takeEnd(p, 1, B)).toBeUndefined();
    expect(endOf(takeEnd(p, 0, B)!, B)).toBe(0);
  });
  it('starts the count only when both are here and nothing has moved', () => {
    const p = takeEnd(fresh(), 0, A, { bothHere: true, now: 1000 })!;
    expect(p.startAt).toBeUndefined();
    expect(takeEnd(p, 1, B, { bothHere: true, now: 2000 })!.startAt).toBe(2000 + COUNTDOWN_MS);
    expect(takeEnd(p, 1, B, { bothHere: false, now: 2000 })!.startAt).toBeUndefined();
    expect(takeEnd(step(p, 0, A, 0), 1, B, { bothHere: true, now: 2000 })!.startAt).toBeUndefined();
  });
  it('swaps until somebody has finished a heave', () => {
    const p = swapEnds(both())!;
    expect([endOf(p, A), endOf(p, B)]).toEqual([0, 1]);
    expect(endOf(takeEnd(takeEnd(fresh(), 0, A)!, 1, A)!, A)).toBe(1);
    expect([canSwap(both(), FREE), canSwap(both(), { fixedSeats: true }), canSwap(step(both(), 1, A, 0), FREE)]).toEqual([true, false, false]);
    expect(swapEnds(step(both(), 1, A, 0))).toBeUndefined();
  });
  it('seats both when the ends belong to a seat', () => {
    expect(freshPull('p', { fixedSeats: true }, CAST).ends.map((e) => e.by)).toEqual([A, B]);
    expect(freshPull('p', { fixedSeats: true }, SOLO).ends.map((e) => e.by)).toEqual([A, FRAY]);
  });
});

describe('heaving', () => {
  it('fills in 1.5 s together, 3 s alone, and never empties', () => {
    expect([fill(0, 1500, true), fill(0, 2999, false) < BAR, fill(0, 3000, false), fill(700, -5, true), fill(1400, 900, true)]).toEqual([BAR, true, BAR, 700, BAR]);
  });
  it('goes step by step together, and straight through when the other one is not here', () => {
    let p = both();
    expect(stepOpen(p, 1, 2, true)).toBe('open');
    p = step(p, 1, A, 0);
    expect([stepOpen(p, 1, 2, true), stepOpen(p, 1, 2, false), stepOpen(p, 0, 2, true)]).toEqual(['wait', 'open', 'open']); // B leaves: mine opens at once
    p = step(p, 1, A, 1);
    expect([stepOpen(p, 1, 2, true), p.ends[1].doneAt]).toEqual(['done', 50]);
    p = step(step(p, 0, B, 0), 0, B, 1);
    expect(p.ends.every((e) => e.doneAt === 50)).toBe(true);
    expect(pullers(p).sort()).toEqual([A, B]);
  });
  it('writes a step once, and only at my own end', () => {
    const p = step(both(), 1, A, 0);
    expect(finishStep(p, 1, { me: A, step: 0, picks: [], total: 2, at: 1 })).toBeUndefined();
    expect(finishStep(p, 0, { me: A, step: 0, picks: [], total: 2, at: 1 })).toBeUndefined();
  });
  it('draws progress', () => {
    expect([endProgress(0, 4), endProgress(1, 4, BAR / 2), endProgress(4, 4, BAR)]).toEqual([0, 38, 100]);
  });
});

describe("Fray's end and a late paw", () => {
  it('takes a free end whole, and leaves the Sway with the one who was not there', () => {
    const mine = step(step(takeEnd(fresh(), 0, A)!, 0, A, 0), 0, A, 1);
    const p = frayFinishes(mine, 1, { total: 2, at: 60, partner: B })!;
    expect(p.ends[1]).toEqual({ by: FRAY, step: 2, picks: [], doneAt: 60 });
    expect([p.swayTo, pullers(p)]).toEqual([B, [A]]);
    expect(frayFinishes(p, 1, { total: 2, at: 61, partner: B })).toBeUndefined();
  });
  it('adds the rest to an end already half pulled, whose steps stay', () => {
    const p = frayFinishes(step(both(), 0, B, 0), 0, { total: 2, at: 60, partner: B })!;
    expect(p.ends[0]).toEqual({ by: B, step: 2, picks: [], doneAt: 60, helped: 'fray' });
    expect([lateEnd(p, B, 2), lateEnd(p, A, 2)]).toEqual([0, null]);
  });
  it('lets a paw be added later, once', () => {
    const mine = step(step(takeEnd(fresh(), 0, A)!, 0, A, 0), 0, A, 1);
    let p = frayFinishes(mine, 1, { total: 2, at: 60, partner: B })!;
    expect([lateEnd(p, B, 2), lateEnd(p, A, 2), lateEnd(mine, B, 2)]).toEqual([1, null, null]);
    p = lateStep(p, 1, { me: B, step: 0, total: 2, at: 900 })!;
    expect(lateStep(p, 1, { me: B, step: 0, total: 2, at: 901 })).toBeUndefined();
    p = lateStep(p, 1, { me: B, step: 1, total: 2, at: 902 })!;
    expect([p.ends[1].late, lateEnd(p, B, 2)]).toEqual([{ by: B, at: 902, step: 2 }, null]);
  });
});

describe('asks', () => {
  const options = [{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }];
  const right: Ask = { prompt: '?', options, rule: 'right', right: 'y', slip: { x: 'Not that.' } };
  const fresher: Ask = { prompt: '?', options, rule: 'no-repeat', slip: 'Again?' };
  it('hold, slip, and point the way', () => {
    expect([answerHolds(right, 'x', []), answerHolds(right, 'y', []), holdingOption(right, []), slipLine(right, 'x')]).toEqual([false, true, 'y', 'Not that.']);
    expect([answerHolds(fresher, 'x', ['x']), holdingOption(fresher, ['x']), slipLine(fresher, 'x')]).toEqual([false, 'y', 'Again?']);
    expect(answerHolds(fresher, 'x', ['x', 'y'])).toBe(true); // more steps than answers is not a wall
  });
  it('tell a line from both answers when there is a table', () => {
    const model = { steps: [{ heave: 'H0', asks: [[], []] }, { heave: 'H1', asks: [[right], [right]], table: { 'y|x': 'Crossed.' } }] } as unknown as PullModel;
    const p = both();
    const pull: PullState = { ...p, ends: [{ ...p.ends[0], picks: ['y'] }, { ...p.ends[1], picks: ['x'] }] };
    expect([picksAt(model, 0, ['y'], 1), heaveLine(model, pull, 0), heaveLine(model, pull, 1), heaveLine(model, p, 1)]).toEqual([['y'], 'H0', 'Crossed.', 'H1']);
  });
});
