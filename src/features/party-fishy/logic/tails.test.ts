import { describe, expect, it } from 'vitest';
import { replay, testGame } from '@/core/match/testing';
import { isIllegalMove } from '@/core/match/game';
import { author, caught, checkTale, guesser, landed, nextTailsView, orderTale, setTier, tailsGame } from './tails';
import { NO_MEMBER, NO_RAFT, roundOps, roundRecord, setOps, totalLines } from './tallies';
import { fact } from './fixtures';
import { scoreFacts } from './score';
import type { Stake, Statements, TailsConfig, TailsMove, TailsState, Three } from './types';

const S: Statements = ['I once fixed a kite', 'I was born at sea', 'I own nine whisks'];
const tell: TailsMove = { t: 'tell', cat: { id: 'tlt-0001', text: 'Before we met' }, s: S };
const guess = (pick: Three, stake: Stake, fib: Three): TailsMove => ({ t: 'guess', pick, stake, fib });
const ctx = { rng: undefined as never, now: 0 };
const start = (talesEach: 1 | 3): TailsState => tailsGame.setup({ players: ['a', 'b'], rng: undefined as never, config: { talesEach } });
const play = (s: TailsState, m: TailsMove, seat: 0 | 1): TailsState => tailsGame.move(s, m, seat, ctx);
const refuses = (run: () => unknown): void => {
  let err: unknown;
  try { run(); } catch (e) { err = e; }
  expect(isIllegalMove(err)).toBe(true);
};
/** Plays whole tales: null = passed. */
function tales(talesEach: 1 | 3, list: ([Three, Stake, Three] | null)[]): TailsState {
  let s = start(talesEach);
  list.forEach((g, k) => {
    s = play(s, tell, author(k));
    s = play(s, g ? guess(...g) : { t: 'pass' }, guesser(k));
  });
  return s;
}

describe('tailsGame', () => {
  it('survives random playouts of both lengths', () => {
    const configs: TailsConfig[] = [{ talesEach: 1 }, { talesEach: 3 }];
    const r = testGame(tailsGame, { randomPlayouts: 60, config: configs });
    expect(r.unfinished).toBe(0);
    expect(r.shortest).toBe(4);
    expect(r.longest).toBe(12);
  });
  it.each([[1, 2], [3, 6]] as const)('with %i each it runs %i tales, taking turns', (each, n) => {
    let s = start(each);
    for (let k = 0; k < n; k++) {
      expect(tailsGame.turn(s)).toBe(k % 2);
      s = play(s, tell, author(k));
      expect(tailsGame.turn(s)).toBe(1 - (k % 2));
      s = play(s, guess(0, 1, 0), guesser(k));
    }
    expect(s.phase).toBe('over');
    expect(tailsGame.turn(s)).toBeNull();
  });
  it('moves fins to the guesser when caught, to the author when not, and nowhere on a pass', () => {
    const s = tales(3, [[1, 3, 1], [0, 2, 1], null]);
    expect(s.fins).toEqual([0, 5]);
    expect(s.tales[2]).toMatchObject({ passed: true });
    expect(s.tales.map(caught)).toEqual([true, false, false]);
    expect(tailsGame.summary?.(s)).toBe('Tale 4 of 6 · 0–5');
  });
  it('ends with a winner or a draw', () => {
    expect(tailsGame.result(tales(1, [[1, 3, 1], [0, 2, 1]]))).toEqual({ winner: 1, scores: [0, 5] });
    expect(tailsGame.result(tales(1, [[1, 2, 1], [1, 2, 1]]))).toEqual({ winner: 'draw', scores: [2, 2] });
    expect(tailsGame.result(tales(1, [null, null]))).toEqual({ winner: 'draw', scores: [0, 0] });
    expect(tailsGame.result(start(1))).toBeNull();
    expect(tailsGame.summary?.(tales(1, [null, null]))).toBe('Tale 2 of 2 · 0–0');
  });
  it('refuses the other seat, the other phase and nonsense', () => {
    const fresh = start(3);
    const told = play(fresh, tell, 0);
    refuses(() => play(fresh, tell, 1));
    refuses(() => play(fresh, guess(0, 1, 0), 1));
    refuses(() => play(fresh, { t: 'pass' }, 1));
    refuses(() => play(told, tell, 0));
    refuses(() => play(told, guess(0, 1, 0), 0));
    refuses(() => play(told, { t: 'guess', pick: 3 as Three, stake: 1, fib: 0 }, 1));
    refuses(() => play(told, { t: 'guess', pick: 0, stake: 4 as Stake, fib: 0 }, 1));
    refuses(() => play(fresh, { ...tell, s: ['a', 'b', 'c'] } as TailsMove, 0));
    refuses(() => play(fresh, { ...tell, s: [S[0], S[0], S[1]] } as TailsMove, 0));
    refuses(() => play(fresh, { ...tell, cat: { id: 'x', text: ' ' } } as TailsMove, 0));
    refuses(() => play(fresh, { ...tell, cat: { id: 'x', text: 'x'.repeat(41) } } as TailsMove, 0));
  });
  it('rewards by tales guessed', () => {
    expect(setTier(tales(3, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]))).toBe('standard');
    expect(setTier(tales(3, [[0, 1, 0], [0, 1, 0], null]))).toBe('quick');
    expect(setTier(tales(1, [null, [0, 1, 0]]))).toBe('none');
  });
});

describe('checkTale and orderTale', () => {
  it('wants three different statements and a fib', () => {
    expect(checkTale(S, 1)).toBe('ok');
    expect(checkTale(S, null)).toBe('no-fib');
    expect(checkTale(['  a ', S[1], S[2]], 0)).toBe('short');
    expect(checkTale(['x'.repeat(81), S[1], S[2]], 0)).toBe('long');
    expect(checkTale(['x'.repeat(80), S[1], S[2]], 0)).toBe('ok');
    expect(checkTale(['The Same Thing', 'same thing', S[2]], 0)).toBe('same');
  });
  it('keeps the fib on its statement through the shuffle', () => {
    const orders = new Set<string>();
    for (let i = 0; i < 40; i++) {
      for (const fib of [0, 1, 2] as const) {
        const o = orderTale(S, fib, `seed${i}`, 2);
        expect(o.s[o.fib]).toBe(S[fib]);
        expect([...o.s].sort()).toEqual([...S].sort());
        expect(orderTale(S, fib, `seed${i}`, 2)).toEqual(o);
        orders.add(o.s.join());
      }
    }
    expect(orders.size).toBe(6);
  });
  it('lands on a dealt category however many came back', () => {
    expect(landed({ cats: ['a', 'b'], spin: 5 })).toBe('b');
    expect(landed({ cats: [], spin: 0 })).toBeUndefined();
  });
});

describe('nextTailsView', () => {
  it('shows how my tale went first, whatever else is going on', () => {
    const s = tales(3, [[0, 1, 0]]);
    expect(nextTailsView(s, 0, [], false)).toEqual({ kind: 'result', k: 0 });
    expect(nextTailsView(tales(3, [null]), 0, [], false)).toEqual({ kind: 'result', k: 0 });
    const t = play(play(s, tell, 1), guess(0, 1, 1), 0);
    expect(nextTailsView(t, 0, [], false)).toEqual({ kind: 'result', k: 0 });
  });
  it('then a guess on its way, then the reveal of my last guess', () => {
    const waiting = play(start(3), tell, 0);
    expect(nextTailsView(waiting, 1, [], true)).toEqual({ kind: 'checking' });
    expect(nextTailsView(tales(3, [[0, 1, 0]]), 1, [], false)).toEqual({ kind: 'reveal', k: 0 });
    expect(nextTailsView(tales(3, [[0, 1, 0]]), 1, [], true)).toEqual({ kind: 'reveal', k: 0 });
  });
  it('then the end, my guess, my tale, or waiting', () => {
    expect(nextTailsView(tales(1, [[0, 1, 0], [0, 1, 0]]), 0, [0, 1], false)).toEqual({ kind: 'final' });
    expect(nextTailsView(play(start(3), tell, 0), 1, [], false)).toEqual({ kind: 'guess' });
    expect(nextTailsView(tales(3, [[0, 1, 0]]), 1, [0], false)).toEqual({ kind: 'tell' });
    expect(nextTailsView(tales(3, [null]), 1, [], false)).toEqual({ kind: 'tell' });
    expect(nextTailsView(play(start(3), tell, 0), 0, [], false)).toEqual({ kind: 'waiting' });
  });
});

describe('shared totals', () => {
  const inc = (ops: ReturnType<typeof setOps>, id: string) => Object.fromEntries(
    ops.flatMap((o) => (o.op === 'inc' && o.id === id ? [[o.field, o.by]] : [])));
  it('counts a round once, by seat', () => {
    const facts = [fact()];
    const s = scoreFacts(facts, ['a', 'b'], [{ step: 0, answer: { fake: 'x' } }, { step: 1, answer: { pick: 'T' } }],
      [{ step: 0, answer: { fake: 'y' } }, { step: 1, answer: { pick: 'P' } }]);
    const ops = roundOps('r1', roundRecord(s, { v: 1, flow: 'batch', facts }, 5), 'a', 5, 3);
    expect(ops[0]).toMatchObject({ op: 'set', coll: 'party-fishy.counted', id: 'r1', opts: { ifRev: 0 } });
    expect(inc(ops, 'raft')).toEqual({ rounds: 1, facts: 1 });
    expect(inc(ops, 'm.a')).toEqual({ pts: 3, truths: 1, landed: 1, roundsWon: 1 });
    expect(inc(ops, 'm.b')).toEqual({});
    expect(ops.at(-1)).toMatchObject({ op: 'merge', patch: { bestTogether: 3 } });
  });
  it('counts a set that ran its course, and only files the tales of one that did not', () => {
    const match = replay(tailsGame, [[0, tell], [1, guess(1, 3, 1)], [1, tell], [0, guess(0, 2, 1)]], { config: { talesEach: 1 } as TailsConfig });
    const ops = setOps('m1', { ...match, players: ['a', 'b'], finishedAt: 9 }, 'a', 9);
    expect(inc(ops, 'raft')).toEqual({ sets: 1, tales: 2 });
    expect(inc(ops, 'm.b')).toEqual({ fins: 5, caught: 1, setsWon: 1 });
    expect(inc(ops, 'm.a')).toEqual({});
    const off = setOps('m2', { ...match, players: ['a', 'b'], state: tales(3, [[0, 1, 0]]), status: 'finished' }, 'a', 9);
    expect(off.map((o) => o.op)).toEqual(['set', 'set']);
  });
  it('says it in counts', () => {
    expect(totalLines(NO_RAFT, NO_MEMBER, NO_MEMBER, { me: 'Ann', partner: 'Bo' })).toEqual([]);
    expect(totalLines({ ...NO_RAFT, rounds: 1, together: 2, bestTogether: 2, sets: 2, tales: 11 }, { ...NO_MEMBER, pts: 5, fins: 7 }, { ...NO_MEMBER, landed: 1, fins: 4 }, { me: 'Ann', partner: 'Bo' }))
      .toEqual(['1 round · 2 truths found together · best 2 of 5', 'Points: Ann 5 · Bo 0', 'Fakes that landed: Ann 0 · Bo 1', '2 sets · Fins: Ann 7 · Bo 4 · 22 true things learned']);
  });
});
