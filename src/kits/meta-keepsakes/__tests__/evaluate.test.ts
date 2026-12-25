import { describe, expect, it } from 'vitest';
import { evaluate, mirrorProgress, mirrorTier, needsBoth, newTiers, storedTier, viewOf, type EvalContext } from '../evaluate';
import { markValue, viewStat, zeroStat } from '../stats';
import type { StatValue } from '../types';
import { keystone, mirror } from './fixtures';

const ctx = (stats: Record<string, Partial<StatValue>>, members = ['ann', 'bob'], secret = 0): EvalContext => ({
  me: 'ann', members, read: (name) => ({ ...zeroStat(), ...stats[name] }), readPrivate: () => secret,
});
const dives = (n: number): EvalContext => ctx({ 'word-dive.plays': { m: { ann: n } } });

describe('tiers', () => {
  const def = keystone({ tiers: [5, 40, 150] });
  it('crosses each threshold exactly once', () => {
    expect([0, 4, 5, 40, 150].map((n) => evaluate(def, dives(n)).tier)).toEqual([0, 0, 1, 2, 3]);
    expect(newTiers(undefined, evaluate(def, dives(4)).tier)).toEqual([]);
    expect(newTiers(undefined, 1)).toEqual(['1']);
    expect(newTiers({ at: { '1': 9 } }, 1)).toEqual([]);
    expect(newTiers({ at: { '1': 9 } }, 2)).toEqual(['2']);
  });
  it('writes both tiers after a jump', () => {
    expect(newTiers(undefined, evaluate(def, dives(45)).tier)).toEqual(['1', '2']);
  });
  it('shows progress toward the next tier, clamped', () => {
    expect(evaluate(def, dives(12))).toMatchObject({ tier: 1, progress: 12, next: 40, fraction: 0.3 });
    const done = evaluate(def, dives(999));
    expect(done).toMatchObject({ tier: 3, progress: 150, fraction: 1 });
    expect(done.next).toBeUndefined();
  });
  it('never takes a stored tier back', () => {
    expect(storedTier({ at: { '1': 5, '2': 6 } })).toBe(2);
    expect(viewOf(def, { at: { '1': 5, '2': 6 } }, dives(3))).toMatchObject({ tier: 2, progress: 3, next: 150 });
  });
  it('keeps a hidden one secret until it is raised', () => {
    const secret = keystone({ hidden: true, tiers: [1] });
    expect(viewOf(secret, undefined, dives(0)).secret).toBe(true);
    expect(viewOf(secret, { at: { '1': 5 } }, dives(1)).secret).toBe(false);
  });
});

describe('reading a counter', () => {
  const v: StatValue = { r: 2, m: { ann: 5, bob: 3 }, b: { ann: 70, bob: 90 } };
  const both = ['ann', 'bob'];
  it('has four views', () => {
    expect(viewStat(v, 'raft', both, 'ann')).toBe(10);
    expect(viewStat(v, 'each', both, 'ann')).toBe(3);
    expect(viewStat(v, 'best', both, 'ann')).toBe(90);
    expect(viewStat(v, 'mine', both, 'ann', 4)).toBe(9);
    expect(viewStat(v, 'each', ['ann'], 'ann')).toBe(0);
  });
  it('counts distinct marks', () => {
    const marks = markValue([['a', new Set(both)], ['b', new Set(['ann'])], ['c', new Set(['bob'])]], both);
    expect(viewStat(marks, 'raft', both, 'ann')).toBe(3);
    expect(viewStat(marks, 'each', both, 'ann')).toBe(1);
    expect(viewStat(marks, 'mine', both, 'ann')).toBe(2);
  });
  it('gives a personal Keystone my own count and my private one', () => {
    const mine = keystone({ scope: 'member', source: { stat: 'x.y' }, tiers: [5] });
    expect(evaluate(mine, ctx({ 'x.y': { m: { ann: 3, bob: 50 } } }, both, 1)).tier).toBe(0);
    expect(evaluate(mine, ctx({ 'x.y': { m: { ann: 3, bob: 50 } } }, both, 2)).tier).toBe(1);
  });
});

describe('mirror Keystones', () => {
  it('counts rounds and rounds each way', () => {
    const { rounds, eachWay } = mirrorProgress({ aX: 3, bY: 2, aY: 1, bX: 1 });
    expect([rounds, eachWay]).toEqual([3, 1]);
    expect(mirrorTier(rounds, eachWay, [1, 3, 2])).toBe(2);
    expect(mirrorTier(6, 2, [1, 3, 2])).toBe(3);
    expect(mirrorTier(9, 1, [1, 3, 2])).toBe(2);
  });
  it('switches to "each way" for the top stone', () => {
    const stats = { 'word-dive.called': { m: { ann: 3, bob: 1 } }, 'word-dive.answered': { m: { ann: 1, bob: 2 } } };
    expect(evaluate(mirror(), ctx(stats))).toMatchObject({ tier: 2, progress: 1, next: 2, eachWay: true });
  });
  it('waits for two', () => {
    expect(evaluate(mirror(), ctx({ 'word-dive.called': { m: { ann: 9 } }, 'word-dive.answered': { m: { ann: 9 } } }, ['ann'])))
      .toMatchObject({ tier: 0, progress: 0 });
  });
  it('knows which ones need both', () => {
    expect(needsBoth(mirror())).toBe(true);
    expect(needsBoth(keystone({ source: { stat: 'a.b', combine: 'each' } }))).toBe(true);
    expect(needsBoth(keystone({ needsBoth: true }))).toBe(true);
    expect(needsBoth(keystone())).toBe(false);
  });
});
