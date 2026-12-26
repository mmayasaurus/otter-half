import { describe, expect, it } from 'vitest';
import { deepLink } from './deepLink';
import { DAILY_SEAL_MS, improve, openBest, reseal, type SplashBest } from './records';
import { doneSplash, freshSave, levelOf, resultOf, slotOf, usableSave } from './gauntlet';

const free = { kind: 'free' } as const;
const daily = { kind: 'daily', raftDay: '2026-12-26' } as const;
const score = (points: number) => ({ points, raw: 1, line: 'x', slips: 0 });

describe('a gauntlet save', () => {
  const save = { ...freshSave('run', daily, 42, 1), done: [doneSplash(score(500), 900.4, 'rolling', true), doneSplash(score(300), 1000, 'calm', false)] };
  it('belongs to one context and one seed', () => {
    expect([slotOf(free), slotOf(daily), slotOf({ kind: 'challenge', challengeId: 'c1' })]).toEqual(['free', 'daily-2026-12-26', 'ch-c1']);
    expect(usableSave(save, daily, 42)).toBe(save);
    expect(usableSave(save, daily, 43)).toBeUndefined();
    expect(usableSave(save, free, undefined)).toBeUndefined();
    expect(usableSave({ ...save, rulesVersion: 2 }, daily, 42)).toBeUndefined();
    expect(usableSave({ ...save, lineup: ['quick-paws'] }, daily, 42)).toBeUndefined();
    expect(usableSave(undefined, daily, 42)).toBeUndefined();
  });
  it('is not offered for a free run with nothing done, but keeps a sealed one', () => {
    expect(usableSave(freshSave('r', free, 4, 1), free, undefined)).toBeUndefined();
    expect(usableSave(freshSave('r', daily, 4, 1), daily, 4)).toBeDefined();
  });
  it('adds up to the result', () => {
    const result = resultOf(save, daily, 'choppy');
    expect(result).toMatchObject({ score: 800, durationMs: 1900, comfort: 'calm', runId: 'run', seed: 42, variantId: 'gauntlet3' });
    expect(Object.values(result.detail!)).toEqual([500, 300]);
    expect(levelOf([], 'choppy')).toBe('choppy');
  });
});

describe('splash bests', () => {
  const best = (points: number): SplashBest => ({ points, raw: 1, comfort: 'rolling', at: 5 });
  it('only ever go up', () => {
    expect(improve(undefined, best(0), undefined, 0)).toBeUndefined();
    expect(improve(best(500), best(500), undefined, 0)).toBeUndefined();
    expect(improve(best(500), best(501), undefined, 0)).toEqual(best(501));
  });
  it('from a sealed run show the partner the best before it, until it opens', () => {
    const one = improve(best(500), best(700), DAILY_SEAL_MS, 0)!;
    expect(openBest(one, 10)).toEqual(best(500));
    expect(openBest(one, DAILY_SEAL_MS)).toEqual(best(700));
    const two = improve(one, best(800), 100, 50)!;
    expect(openBest(two, 200)).toEqual(best(500));
    expect(two.sealed!.until).toBe(DAILY_SEAL_MS);
    expect(openBest(improve(undefined, best(9), 100, 0), 10)).toBeUndefined();
    expect(openBest(reseal(one, undefined), 10)).toEqual(best(700));
    expect(openBest(reseal(one, 20), 30)).toEqual(best(700));
    expect(openBest(undefined, 0)).toBeUndefined();
  });
});

describe('the arcade\'s deep links', () => {
  const to = (query: string) => deepLink(new URLSearchParams(query));
  it('lead to the right screen, and anything else to the lobby', () => {
    expect(to('daily=2026-12-26')).toBe('/gauntlet?daily=2026-12-26');
    expect(to('challenge=a b&mode=live')).toBe('/gauntlet?challenge=a%20b');
    expect([to('mode=live'), to('mode=gauntlet'), to('mode=practice')]).toEqual(['/live', '/gauntlet', '/practice']);
    expect([to(''), to('mode=high-five'), to('challenge=')]).toEqual([null, null, null]);
  });
});
