import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BotNoMoves, BotNotToMove } from './types';
import type { BotSpec, SearchJob, Seat } from './types';
import { localBot } from './connect';
import { decide, moveKey } from './decide';
import { decisionKey, streamsFor } from './rand';
import { alphaBeta } from './strategies/alphaBeta';
import { greedy, ruleBased, switchStrategy, withTuning } from './strategies/simple';
import { checkDeterminize, fakeClock, fixtures, selfPlay } from './testing';
import type { PeekState, TicMove, TicState } from './testing';
import { flat, ladderSpec, nimSpec, pile, rungs, tic, ticSpec } from './testkit';
import { tuneLevels } from './levels';

vi.setConfig({ testTimeout: 30_000 }); // real searches, on a machine that may be very busy

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());
const steady = (p = {}) => tuneLevels({ ripple: { timeBoxMs: 1500, depth: 2, ...p }, swell: { timeBoxMs: 1500, depth: 2, ...p }, surge: { timeBoxMs: 1500, depth: 3, ...p } });
const still = { now: () => 0 };

describe('who may ask', () => {
  it('refuses when the game is over, the seat is not to move, or nothing is legal', () => {
    const spec = ticSpec(steady());
    expect(() => decide(spec, tic([0, 1, 2], [3, 4]), 1, 'swell', 's')).toThrow(BotNoMoves);
    expect(() => decide(spec, tic([], []), 1, 'swell', 's')).toThrow(BotNotToMove);
    const stuck = { ...spec, game: { ...spec.game, legalMoves: () => [] } };
    expect(() => decide(stuck, tic([], []), 0, 'swell', 's')).toThrow(BotNoMoves);
  });
  it('accepts either seat in a simultaneous phase', () => {
    const spec = ladderSpec(steady());
    const both = { ...spec, game: { ...spec.game, toMove: () => 'both' as const, legalMoves: () => [{ rung: 0 }, { rung: 1 }] } };
    for (const seat of [0, 1] as Seat[]) expect(decide(both, rungs([5, 1]), seat, 'surge', 's').move.rung).toBeLessThan(2);
  });
  it('answers a single legal move without searching', () => {
    const spec: BotSpec<any, any> = { game: fixtures.nim, levels: steady(), strategy: { ...nimSpec(3).strategy, begin: () => { throw new Error('no'); } } as never };
    const d = decide(spec, pile(1), 0, 'surge', 's');
    expect(d.move).toEqual({ take: 1 });
    expect(d.info).toMatchObject({ depth: 0, nodes: 0, gap: null, top: [] });
  });
});

describe('determinism', () => {
  it('gives the same move from every entry point', async () => {
    const t = ticSpec(steady());
    const l = ladderSpec(steady());
    const tBot = localBot(t, still);
    const lBot = localBot(l, still);
    let varied = 0;
    const base = moveKey(l.game, decide(l, rungs([100, 80, 60, 40]), 0, 'ripple', 'fixed').move);
    for (let i = 0; i < 100; i++) {
      const seed = `m#${i}`;
      const view = tic([i % 9], [], 1);
      const scores = rungs([100, 80, 60, 40]);
      for (const level of ['ripple', 'surge'] as const) {
        const b = moveKey(l.game, decide(l, scores, 0, level, seed).move);
        expect(moveKey(l.game, decide(l, scores, 0, level, seed).move)).toBe(b);
        expect(moveKey(l.game, await lBot.choose(scores, 0, level, seed))).toBe(b);
        if (level === 'ripple' && b !== base) varied += 1;

        if (i >= 25) continue; // real searches: every opening square, nearly three times over
        const a = moveKey(t.game, decide(t, view, 1, level, seed, still).move);
        expect(moveKey(t.game, decide(t, view, 1, level, seed, still).move)).toBe(a);
        expect(moveKey(t.game, await tBot.choose(view, 1, level, seed))).toBe(a);
        const strategy = t.strategy as ReturnType<typeof alphaBeta<any, any>>;
        expect(moveKey(t.game, strategy.pick(t.game, view, 1, t.levels[level], streamsFor(decisionKey(seed, level, 1, 'move')).choose))).toBe(a);
      }
    }
    expect(varied).toBeGreaterThan(0);
  });
  it('is not shifted by a strategy that draws more numbers', () => {
    const policy = (draws: number) => ({ ...ladderSpec(steady()), strategy: ruleBased<any, any>((v, legal, _s, _l, rng) => {
      for (let i = 0; i < draws; i++) rng();
      return legal.map((move) => ({ move, score: v.scores[move.rung] }));
    }) });
    for (let i = 0; i < 50; i++) {
      expect(decide(policy(0), rungs([9, 8, 7]), 0, 'ripple', `d${i}`).move).toEqual(decide(policy(30), rungs([9, 8, 7]), 0, 'ripple', `d${i}`).move);
    }
  });
});

describe('strategies', () => {
  it('greedy ranks, reports the gap, and treats broken scores as 0', () => {
    const spec = { ...ladderSpec(flat({})), strategy: greedy<any, any>({ score: (s, m) => (m.rung === 2 ? NaN : s.scores[m.rung]) }) };
    const d = decide(spec, rungs([10, 40, 9999, -5]), 0, 'surge', 's');
    expect(d.info).toMatchObject({ strategy: 'greedy', depth: 1, gap: 30, top: [{ key: '1', score: 40 }, { key: '0', score: 10 }, { key: '2', score: 0 }] });
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('ruleBased hands the policy its level and tuning, and accepts moves that are arrays', () => {
    const levels = steady();
    const seen: unknown[] = [];
    const spec = { ...ladderSpec(levels), strategy: ruleBased<any, any>((_v, legal, seat, level, _r, tune) => { seen.push(seat, level, tune.depth); return legal[1]; }) };
    expect(decide(spec, rungs([1, 2]), 0, 'surge', 's').move).toEqual({ rung: 1 });
    expect(seen).toEqual([0, 'surge', 3]);
    spec.strategy.pick(spec.game, rungs([1, 2]), 0, levels.ripple, () => 0.5);
    expect(seen.slice(3)).toEqual([0, 'ripple', 2]);

    const pairs: BotSpec<any, any> = {
      game: { ...fixtures.ladder, legalMoves: () => [[0, 1], [1, 0]], encode: undefined } as never, levels, strategy: ruleBased<any, any>((_v, legal) => legal[1]),
    };
    expect(decide(pairs, rungs([1, 2]), 0, 'surge', 's').move).toEqual([1, 0]);
  });
  it('switchStrategy and withTuning forward the name and the tuning that really applied', () => {
    const l = ladderSpec(tuneLevels({ surge: { blunderRate: 0.5, evalNoise: 500, blunderSpan: 1e9 } }));
    const sharp = withTuning(l.strategy as ReturnType<typeof greedy<any, any>>, { blunderRate: 0, evalNoise: 0, thinkMs: [100, 100] });
    const spec = { ...l, strategy: switchStrategy<any, any>((v) => (v.scores.length > 2 ? sharp : ruleBased((_s, legal) => legal[1]))) };
    for (let i = 0; i < 60; i++) {
      const d = decide(spec, rungs([10, 9, 8]), 0, 'surge', `s${i}`);
      expect(d.move.rung).toBe(0);
      expect(d.info.strategy).toBe('greedy');
      expect(d.info.thinkMs).toBe(100);
    }
    expect(decide(spec, rungs([10, 9]), 0, 'surge', 's')).toMatchObject({ move: { rung: 1 }, info: { strategy: 'ruleBased' } });
  });
  it('switchStrategy can put a quick rule before a search, with the level’s own chances', () => {
    const l = ladderSpec(tuneLevels({ ripple: { evalNoise: 0 }, surge: { blunderRate: 0, evalNoise: 0 } }));
    const search = l.strategy as ReturnType<typeof greedy<any, any>>;
    const guarded = switchStrategy<any, any>((v, _seat, _level, rng, tune) => {
      const block = v.scores.length - 1; // pretend the last rung stops a threat
      return rng() < tune.blunderRate ? search : ruleBased(() => ({ rung: block }));
    });
    const used = (level: 'ripple' | 'surge') => Array.from({ length: 400 }, (_, i) =>
      decide({ ...l, strategy: guarded }, rungs([9, 8, 7]), 0, level, `g${i}`).info.strategy).filter((s) => s === 'greedy').length;
    expect(used('surge')).toBe(0);
    expect(used('ripple') / 400).toBeGreaterThan(0.18);
    expect(used('ripple') / 400).toBeLessThan(0.32);
  });
  it('withTuning can lengthen the time box and is validated', () => {
    const c = fakeClock({ perReadMs: 1 });
    const deadlines: number[] = [];
    const probe = { name: 'probe', describe: () => '', pick: () => ({ rung: 0 }), begin: (ctx: any) => {
      deadlines.push(ctx.deadline - c.now());
      return { step: () => true, result: () => ({ moves: [{ move: { rung: 0 }, score: 0, exact: true }], scored: true, depth: 1, nodes: 1, timedOut: false }) };
    } };
    const spec = { ...ladderSpec(flat({ timeBoxMs: 100 })), strategy: withTuning<any, any>(probe, () => ({ timeBoxMs: 99_999 })) };
    decide(spec, rungs([1, 2]), 0, 'surge', 's', { now: c.now });
    expect(deadlines[0]).toBeGreaterThan(1490);
    expect(deadlines[0]).toBeLessThanOrEqual(1500);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('replaces an illegal choice with a legal move', () => {
    const bad = (move: unknown) => ({ ...ladderSpec(flat({})), strategy: ruleBased<any, any>(() => move) });
    for (const move of [{ rung: 77 }, null, undefined, []]) {
      const d = decide(bad(move), rungs([1, 2, 3]), 0, 'surge', 's');
      expect(d.info.degraded).toBe('illegal-move');
      expect([0, 1, 2]).toContain(d.move.rung);
    }
  });
});

describe('self-play', () => {
  it('orders the levels on tic-tac-toe', () => {
    const worth = [2, 1, 2, 1, 3, 1, 2, 1, 2]; // centre, corners, edges; on an empty board one of each will do
    const strategy = alphaBeta<TicState, TicMove>({
      evaluate: () => 0,
      order: (s, moves) => (s.cells.every((c) => c === null) ? [4, 0, 1].map((cell) => ({ cell }))
        : [...moves].sort((a, b) => worth[b.cell]! - worth[a.cell]!)),
    });
    // A search depends only on the position and the depth here, so the test remembers each one.
    const seen = new Map<string, SearchJob<TicMove>>();
    const remembered: typeof strategy = { ...strategy, begin(ctx) {
      const key = JSON.stringify([ctx.view, ctx.tune.depth]);
      if (!seen.has(key)) seen.set(key, strategy.begin(ctx));
      return seen.get(key)!;
    } };
    const levels = tuneLevels({ ripple: { depth: 1 }, surge: { depth: 9 } });
    const r = selfPlay({ ...ticSpec(levels), strategy: remembered }, { games: 200, levels: ['surge', 'ripple'], rules: {}, seed: 'sp' });
    expect(r.wins[1]).toBe(0);
    expect(r.wins[0]).toBeGreaterThanOrEqual(40);
    expect(r.wins[0] + r.draws).toBe(200);
  }, 60_000);
  it('counts games that do not end, and is repeatable', () => {
    const spec: BotSpec<any, any> = { game: fixtures.endless, strategy: greedy({ score: () => 0 }), levels: steady() };
    expect(selfPlay(spec, { games: 2, levels: ['swell', 'swell'], rules: {}, seed: 'e', maxCommits: 7 })).toEqual({ wins: [0, 0], draws: 0, unfinished: 2, commits: 14 });
    const o = { games: 20, levels: ['swell', 'ripple'] as ['swell', 'ripple'], rules: { pile: 21 }, seed: 'n' };
    expect(selfPlay(nimSpec(3), o)).toEqual(selfPlay(nimSpec(3), o));
  });
  it('credits the level, not the seat', () => {
    // Pile 5 is won by whoever opens and plays well; pile 4 by the other.
    const spec = { ...nimSpec(9), levels: tuneLevels({ surge: { depth: 9, blunderRate: 0, evalNoise: 0 } }) };
    expect(selfPlay(spec, { games: 10, levels: ['surge', 'surge'], rules: { pile: 5 }, seed: 'c' }).wins).toEqual([5, 5]);
    expect(selfPlay(spec, { games: 10, levels: ['surge', 'surge'], rules: { pile: 5 }, seed: 'c', alternateFirst: false }).wins).toEqual([10, 0]);
  });
  it('plays games with dice and hidden parts through views only', () => {
    const roll: BotSpec<any, any> = { game: fixtures.roller, strategy: ruleBased((_v, legal) => legal[0]), levels: steady() };
    expect(selfPlay(roll, { games: 6, levels: ['surge', 'ripple'], rules: { target: 12 }, seed: 'r' }).unfinished).toBe(0);
    const guess: BotSpec<any, any> = { game: fixtures.peek, strategy: greedy({ score: (v, m) => (v.secret === m.guess ? 1000 : 0) }), levels: flat({}) };
    const r = selfPlay(guess, { games: 200, levels: ['surge', 'surge'], rules: { secret: 2 }, seed: 'p', alternateFirst: false });
    expect(r.wins[0]).toBeGreaterThan(20); // a one-in-five guess, not a certainty
    expect(r.wins[0]).toBeLessThan(60);
    expect(warn).not.toHaveBeenCalled();
  });
});

it('checkDeterminize accepts honest worlds and rejects wrong ones', () => {
  const states: PeekState[] = [{ secret: 2, guess: null }, { secret: 5, guess: 3 }];
  const fill = (v: PeekState, _s: Seat, rng: () => number) => (v.secret === -1 ? { ...v, secret: 1 + Math.floor(rng() * 5) } : v);
  expect(() => checkDeterminize(fixtures.peek, fill, states, 0)).not.toThrow();
  expect(() => checkDeterminize(fixtures.peek, (v: PeekState) => ({ ...v, guess: 1 }), states, 0)).toThrow(/seat 0/);
  expect(() => checkDeterminize(fixtures.peek, (v: PeekState) => { v.guess = 1; return v; }, [{ secret: 2, guess: null }], 0)).toThrow(/changed the view/);
});
