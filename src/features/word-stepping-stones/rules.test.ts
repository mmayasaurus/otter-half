import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { testGame } from '@/core/match/testing';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { crossingFromPair } from './generate';
import { game } from './game';
import {
  addToTotals, capFor, earsRead, formatMs, gradeOf, maySend, memberLetter, newRun, nextStone, readRun, relayMove, relayResult, relaySetup,
  resultOf, shortestPath, stepRun, versusOutcome,
} from './rules';
import type { Crossing, RelayMove, RelaySeat, RelayState, Run, VersusResult } from './rules';

const X: Crossing = { v: 1, len: 4, tier: 'short', start: 'wave', target: 'sand', par: 3, route: ['save', 'sane', 'sand'], dictVersion: 'd', genVersion: 1 };
const lay = (run: Run, w: string, more: { ears?: boolean; gift?: boolean } = {}) => stepRun(run, { t: 'lay', w, at: 5, ...more }, X);
const back = (run: Run) => stepRun(run, { t: 'back', at: 6 }, X);

describe('stepRun', () => {
  it('lays, steps back and counts both', () => {
    let run = stepRun(newRun(), { t: 'start', at: 1 }, X);
    run = lay(run, 'save');
    expect(run).toMatchObject({ path: ['save'], steps: 1, backs: 0, startedAt: 1, end: null });
    run = back(run);
    expect(run).toMatchObject({ path: [], steps: 2, backs: 1 });
    expect(() => back(run)).toThrow(RangeError);
  });
  it('starts the clock once', () => {
    const run = stepRun(newRun(), { t: 'start', at: 1 }, X);
    expect(stepRun(run, { t: 'start', at: 9 }, X).startedAt).toBe(1);
  });
  it('refuses the start, a repeat and more than one letter', () => {
    const run = lay(newRun(), 'save');
    expect(() => lay(run, 'wave')).toThrow('Already');
    expect(() => lay(lay(run, 'sane'), 'save')).toThrow('Already');
    expect(() => lay(run, 'sand')).toThrow('one letter');
  });
  it('ends at the far bank and never changes afterwards', () => {
    const run = lay(lay(lay(newRun(), 'save'), 'sane'), 'sand');
    expect(run).toMatchObject({ end: 'across', steps: 3, endedAt: 5 });
    expect(stepRun(run, { t: 'swim', at: 9 }, X)).toBe(run);
    expect(back(run)).toBe(run);
  });
  const wander = (n: number) => {
    let run = newRun();
    while (run.steps < n) run = run.path.length ? back(run) : lay(run, 'save');
    return run;
  };
  it('ends at the cap, and the last allowed step may still cross', () => {
    expect(wander(13).end).toBeNull();
    expect(wander(14).end).toBe('cap');
    const run = lay(lay(wander(11), 'sane'), 'sang');
    expect(run).toMatchObject({ steps: 13, end: null });
    expect(lay(run, 'sand')).toMatchObject({ steps: 14, end: 'across' });
  });
  it('remembers ears and gifts', () => {
    const run = lay(lay(newRun(), 'save', { ears: true }), 'sane', { gift: true });
    expect(run).toMatchObject({ ears: true, gifts: 1 });
  });
  it('swims', () => expect(stepRun(newRun(), { t: 'swim', at: 3 }, X)).toMatchObject({ end: 'swam', endedAt: 3, steps: 0 }));
  it('reads back a run whose empty fields were dropped', () => expect(readRun({ path: ['save'], steps: 1 })).toEqual({ ...newRun(), path: ['save'], steps: 1 }));
});

it('caps and grades', () => {
  expect([3, 5, 7, 12].map(capFor)).toEqual([14, 18, 22, 28]);
  expect([-1, 0, 1, 2, 3, 5, 6, 20].map((over) => gradeOf(4 + over, 4, true)))
    .toEqual(['dry', 'dry', 'damp', 'damp', 'splashy', 'splashy', 'soggy', 'soggy']);
  expect(gradeOf(4, 4, false)).toBe('swam');
});

describe('finding the way', () => {
  const D = new Map([['sand', 0], ['sane', 1], ['sang', 1], ['save', 2], ['same', 2], ['wave', 3]]);
  const links: Record<string, string[]> = { wave: ['save'], save: ['same', 'sane', 'wave'], same: ['sane', 'save'], sane: ['same', 'sand', 'sang', 'save'] };
  const stub = (common: string[]) => ({ neighbours: (w: string) => links[w] ?? [], isCommon: (w: string) => common.includes(w) });
  it('reads the ears', () => {
    expect(earsRead(D, 'wave', 'save')).toBe('warmer');
    expect(earsRead(D, 'save', 'wave')).toBe('colder');
    expect(earsRead(D, 'save', 'same')).toBe('same');
    expect(earsRead(D, 'save', 'savy')).toBe('lost');
    expect(earsRead(D, 'savy', 'save')).toBe('warmer');
  });
  it('prefers common words, then the alphabet', () => {
    const two = { neighbours: () => ['sang', 'sane'], isCommon: (w: string) => w === 'sang' };
    expect(nextStone(two, D, 'save', new Set())).toBe('sang');
    expect(nextStone({ ...two, isCommon: () => false }, D, 'save', new Set())).toBe('sane');
    expect(nextStone(two, D, 'save', new Set(['sang']))).toBe('sane');
    expect(nextStone(two, D, 'save', new Set(['sang', 'sane']))).toBeNull();
    expect(nextStone(two, D, 'zzzz', new Set())).toBeNull();
  });
  it('walks a shortest path', () => {
    expect(shortestPath(stub([]), D, 'wave')).toEqual(['save', 'sane', 'sand']);
    expect(shortestPath(stub([]), D, 'sand')).toEqual([]);
    expect(shortestPath(stub([]), D, 'zzzz')).toBeNull();
  });
});

describe('versusOutcome', () => {
  const r = (over: Partial<VersusResult>): VersusResult => ({ crossed: true, steps: 4, backs: 0, ms: 60_000, path: [], ears: false, gifts: 0, endedAt: 0, ...over });
  const both = (a: VersusResult, b: VersusResult, clock = true) => [versusOutcome(a, b, clock), versusOutcome(b, a, clock)];
  it('is fair from both sides', () => {
    expect(both(r({}), r({ crossed: false, steps: 1 }))).toEqual([
      { kind: 'win', winner: 'me', how: 'crossed', margin: 0 }, { kind: 'win', winner: 'them', how: 'crossed', margin: 0 }]);
    expect(both(r({ steps: 3 }), r({ steps: 5, ms: 1 }))).toEqual([
      { kind: 'win', winner: 'me', how: 'steps', margin: 2 }, { kind: 'win', winner: 'them', how: 'steps', margin: 2 }]);
    expect(both(r({ crossed: false }), r({ crossed: false }))).toEqual([{ kind: 'both-swam' }, { kind: 'both-swam' }]);
  });
  it('ties within the window, and always without the clock', () => {
    expect(both(r({}), r({ ms: 75_000 }))).toEqual([{ kind: 'in-step' }, { kind: 'in-step' }]);
    expect(both(r({}), r({ ms: 75_001 }))).toEqual([
      { kind: 'win', winner: 'me', how: 'time', margin: 15_001 }, { kind: 'win', winner: 'them', how: 'time', margin: 15_001 }]);
    expect(both(r({}), r({ ms: 900_000 }), false)).toEqual([{ kind: 'in-step' }, { kind: 'in-step' }]);
  });
  it('turns a run into a result', () => {
    const run = lay(stepRun(newRun(), { t: 'start', at: 1 }, X), 'save');
    expect(resultOf(stepRun(run, { t: 'swim', at: 11 }, X))).toEqual({ crossed: false, steps: 1, backs: 0, ms: 10, path: ['save'], ears: false, gifts: 0, endedAt: 11 });
  });
});

describe('relayMove', () => {
  const at = (moves: [RelayMove, RelaySeat][]): RelayState => moves.reduce((s, [m, seat]) => relayMove(s, m, seat), relaySetup(X));
  const refused = (s: RelayState, m: RelayMove, seat: RelaySeat): string => {
    try {
      relayMove(s, m, seat);
    } catch (e) {
      if (isIllegalMove(e)) return e.message;
      throw e;
    }
    return 'allowed';
  };
  const start = relaySetup(X);
  it('alternates and remembers who laid what', () => {
    const s = at([[{ t: 'lay', w: 'save' }, 0], [{ t: 'lay', w: 'sane' }, 1]]);
    expect(s).toMatchObject({ path: [{ w: 'save', by: 0 }, { w: 'sane', by: 1 }], steps: 2, next: 0 });
    expect(refused(s, { t: 'back' }, 1)).toMatch(/not your stone/);
  });
  it('says why a move is refused', () => {
    expect(refused(start, { t: 'lay', w: 'sand' }, 0)).toBe('Change exactly one letter.');
    expect(refused(start, { t: 'lay', w: 'WAVY' }, 0)).toBe('Change exactly one letter.');
    expect(refused(start, { t: 'lay', w: 'wave' }, 0)).toBe('Already a stone.');
    expect(refused(start, { t: 'back' }, 0)).toBe('Nothing to step back from.');
  });
  it('tosses once each, and never straight back', () => {
    const s = relayMove(start, { t: 'toss' }, 0);
    expect(s).toMatchObject({ steps: 0, next: 1, tosses: [1, 0], lastToss: true });
    expect(refused(s, { t: 'toss' }, 1)).toMatch(/just tossed/);
    const later = at([[{ t: 'toss' }, 0], [{ t: 'lay', w: 'save' }, 1]]);
    expect(refused(later, { t: 'toss' }, 0)).toMatch(/already tossed/);
  });
  it("lifts the partner's stone, for a step", () => {
    expect(at([[{ t: 'lay', w: 'save' }, 0], [{ t: 'back', ears: true }, 1]])).toMatchObject({ path: [], steps: 2, backs: 1, ears: true });
  });
  it('ends at par, over par and at the cap', () => {
    const par = at([[{ t: 'lay', w: 'save' }, 0], [{ t: 'lay', w: 'sane' }, 1], [{ t: 'lay', w: 'sand' }, 0]]);
    expect(relayResult(par)).toEqual({ winner: 'both', reason: 'par', scores: [3, 3] });
    expect(refused(par, { t: 'back' }, 1)).toMatch(/over/);
    expect(relayResult({ ...par, steps: 5 })).toEqual({ winner: 'both', reason: 'across', scores: [5, 3] });
    let s = start;
    while (!s.end) s = relayMove(s, s.path.length ? { t: 'back' } : { t: 'lay', w: 'save' }, s.next);
    expect(relayResult(s)).toEqual({ winner: 'nobody', reason: 'cap', scores: [14, 3] });
    expect(relayResult(start)).toBeNull();
  });
  it('is a well-behaved Match kit game', () => {
    const dict = loadTestDictionary();
    const x = crossingFromPair(dict, 'wave', 'sand');
    if (!x) throw new Error('wave and sand should be connected');
    testGame(game, {
      randomPlayouts: 20, config: { v: 1, x },
      sample: (s, _seat, r): RelayMove => {
        const roll = r.next();
        if (roll < 0.15) return { t: 'back' };
        if (roll < 0.25) return { t: 'toss' };
        const words = dict.neighbours(s.path[s.path.length - 1]?.w ?? s.x.start, 'all');
        return { t: 'lay', w: words[Math.floor(r.next() * words.length)] };
      },
    });
  }, 60_000);
});

it('gives the earlier member the letter a', () => {
  const two = [{ id: 'q', joinedAt: 5 }, { id: 'p', joinedAt: 9 }];
  expect([memberLetter(two, 'q'), memberLetter(two, 'p')]).toEqual(['a', 'b']);
  const tie = [{ id: 'q', joinedAt: 5 }, { id: 'p', joinedAt: 5 }];
  expect([memberLetter(tie, 'q'), memberLetter(tie, 'p')]).toEqual(['b', 'a']);
  expect(memberLetter([{ id: 'q', joinedAt: 5 }], 'q')).toBe('a');
});

it('keeps totals, clocks and nudges honest', () => {
  const crossed = { ...newRun(), end: 'across' as const, steps: 3 };
  const once = addToTotals(undefined, crossed, X);
  expect(once).toEqual({ played: 1, crossed: 1, atPar: 1, steps: 3, par: 3 });
  expect(addToTotals(once, { ...crossed, end: 'swam' }, X)).toEqual({ ...once, played: 2 });
  expect([0, 72_000, 3_725_000].map(formatMs)).toEqual(['0:00', '1:12', '1:02:05']);
  const h = 3_600_000;
  expect(maySend(0, undefined, undefined, h - 1)).toBe(false);
  expect(maySend(0, undefined, undefined, h)).toBe(true);
  expect(maySend(0, h, 1, 2 * h - 1)).toBe(false);
  expect(maySend(0, h, 1, 2 * h)).toBe(true);
  expect(maySend(0, h, 2, 9 * h)).toBe(false);
});
