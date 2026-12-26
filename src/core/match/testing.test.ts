import { describe, expect, it } from 'vitest';
import { lanternRelay, pebbles, tideToss, type PebblesMove, type PebblesState } from './fixtures';
import { defineGame, IllegalMove, type GameDef, type Seat } from './game';
import { assertJson, replay, testGame } from './testing';

const def: GameDef<PebblesState, PebblesMove, { pebbles: number }> = { ...pebbles };
const broken = (id: string, patch: Partial<GameDef<PebblesState, PebblesMove, { pebbles: number }>>) =>
  defineGame<PebblesState, PebblesMove, { pebbles: number }>({ ...def, ...patch, id: `meta-broken-${id}` });

describe('testGame', () => {
  it('passes well-behaved games and reports what it played', () => {
    const report = testGame(pebbles, { randomPlayouts: 60, config: [{ pebbles: 10 }, { pebbles: 4 }] });
    expect(report.playouts).toBe(60);
    expect(report.wins[0] + report.wins[1]).toBe(60);
    expect(report.wins[0]).toBeGreaterThan(0);
    expect(report.wins[1]).toBeGreaterThan(0);
    expect(report.shortest).toBeGreaterThanOrEqual(2);
    expect(report.longest).toBeLessThanOrEqual(10);
    expect(report.aiMovesChecked).toBeGreaterThan(0);
    expect(report.unfinished).toBe(0);
  });

  it('is reproducible for a seed', () => {
    expect(testGame(pebbles, { randomPlayouts: 20, seed: 'x' })).toEqual(testGame(pebbles, { randomPlayouts: 20, seed: 'x' }));
  });

  it('plays simultaneous and co-op games', () => {
    const toss = testGame(tideToss, { randomPlayouts: 40 });
    expect(toss.wins[0] + toss.wins[1]).toBe(40);
    const relay = testGame(lanternRelay, { randomPlayouts: 40 });
    expect(relay.coopWins + relay.coopLosses).toBe(40);
    expect(relay.coopWins).toBeGreaterThan(0);
  });

  it('refuses a match document that outgrows what can be stored', () => {
    const hoarder = broken('hoarder', { setup: (ctx) => ({ ...pebbles.setup(ctx), junk: 'x'.repeat(60_000) }) as PebblesState });
    expect(() => testGame(hoarder, { randomPlayouts: 1 })).toThrow(/64 KB/);
  });

  it('can sample moves instead of listing them, or fall back to the AI', () => {
    const noList = broken('nolist', { moves: undefined });
    expect(testGame(noList, { randomPlayouts: 10, sample: (_s, _seat, rng) => ({ take: rng.int(1, 4) }) }).playouts).toBe(10);
    expect(testGame(noList, { randomPlayouts: 10 }).playouts).toBe(10);
    expect(() => testGame(broken('nothing', { moves: undefined, ai: undefined }))).toThrow(/moves\(state, seat\)/);
  });

  it('catches a move() that changes its input', () => {
    const game = broken('mutates', {
      move: (s, move, seat) => {
        if (s.winner !== null || s.next !== seat) throw new IllegalMove('no');
        s.left -= move.take;
        return s;
      },
    });
    expect(() => testGame(game)).toThrow(/change the state it was given/);
  });

  it('catches a move() that lets the wrong seat move', () => {
    const game = broken('anyseat', {
      move: (s, move, seat) => {
        if (s.winner !== null) throw new IllegalMove('over');
        const left = s.left - move.take;
        return { left, next: seat === 0 ? 1 : 0, winner: left <= 0 ? seat : null };
      },
    });
    expect(() => testGame(game)).toThrow(/although it is seat/);
    expect(testGame(game, { strictTurns: false, randomPlayouts: 5 }).playouts).toBe(5);
  });

  it('catches moves accepted after the game is over', () => {
    const game = broken('zombie', {
      move: (s, move, seat) => {
        if (s.next !== seat) throw new IllegalMove('no');
        const left = Math.max(0, s.left - move.take);
        return { left, next: seat === 0 ? 1 : 0, winner: left === 0 ? (s.winner ?? seat) : null };
      },
    });
    expect(() => testGame(game)).toThrow(/after the game was over/);
  });

  it('catches hidden randomness', () => {
    const game = broken('dice', {
      move: (s, move, seat) => {
        const next = pebbles.move(s, move, seat, { rng: null as never, now: 0 });
        return { ...next, left: next.left, noise: Math.random() } as PebblesState;
      },
    });
    expect(() => testGame(game)).toThrow(/not deterministic/);
  });

  it('catches state that is not plain JSON', () => {
    const game = broken('dates', {
      setup: ({ config }) => ({ left: config.pebbles, next: 0, winner: null, at: new Date(0) }) as unknown as PebblesState,
    });
    expect(() => testGame(game)).toThrow(/plain JSON/);
    expect(() => assertJson({ a: [1, NaN] })).toThrow(/finite/);
    expect(() => assertJson({ a: [undefined] })).toThrow(/undefined/);
    expect(() => assertJson({ a: undefined, b: [1, 'x', null, { c: true }] })).not.toThrow();
  });

  it('catches turn() and result() disagreeing', () => {
    const noResult = broken('noresult', { result: () => null });
    expect(() => testGame(noResult)).toThrow(/needs a result/);
    const stillTurn = broken('stillturn', { turn: (s) => s.next });
    expect(() => testGame(stillTurn)).toThrow(/must be null when the game is over/);
    const badWinner = broken('winner', { result: (s) => (s.winner === null ? null : { winner: 'both' }) });
    expect(() => testGame(badWinner)).toThrow(/winner/);
  });

  it('catches an AI that plays illegal moves and a moves() list the game refuses', () => {
    const badAi = broken('badai', { ai: () => ({ take: 9 }) });
    expect(() => testGame(badAi)).toThrow(/ai\(easy\) returned the illegal move/);
    const badList = broken('badlist', { moves: (s, seat) => (s.winner !== null || s.next !== seat ? [] : [{ take: 5 }]) });
    expect(() => testGame(badList)).toThrow(/move\(\) refuses it/);
    const emptyList = broken('empty', { moves: () => [] });
    expect(() => testGame(emptyList)).toThrow(/lists no move/);
  });

  it('catches games that never end', () => {
    const endless = defineGame<{ next: Seat }, null>({
      id: 'meta-broken-endless',
      name: 'Endless',
      setup: () => ({ next: 0 }),
      turn: (s) => s.next,
      moves: (s, seat) => (s.next === seat ? [null] : []),
      move: (s, _m, seat) => {
        if (s.next !== seat) throw new IllegalMove('no');
        return { next: seat === 0 ? 1 : 0 };
      },
      result: () => null,
    });
    expect(() => testGame(endless, { randomPlayouts: 1, maxMoves: 30 })).toThrow(/still running after 30 moves/);
    expect(testGame(endless, { randomPlayouts: 2, maxMoves: 30, allowUnfinished: true }).unfinished).toBe(2);
  });

  it('runs the author\'s own invariant on every position', () => {
    let seen = 0;
    testGame(pebbles, {
      randomPlayouts: 5,
      check: (state, match) => {
        seen++;
        if (state.left < 0) throw new Error('negative pebbles');
        expect(match.game).toBe(pebbles.id);
      },
    });
    expect(seen).toBeGreaterThan(10);
  });
});

describe('replay', () => {
  it('replays a line of moves through the kit', () => {
    const m = replay(pebbles, [
      [0, { take: 3 }],
      [1, { take: 3 }],
      [0, { take: 3 }],
      [1, { take: 1 }],
    ]);
    expect(m).toMatchObject({ status: 'finished', moveCount: 4, result: { winner: 1 } });
    expect(() => replay(pebbles, [[1, { take: 1 }]])).toThrow(IllegalMove);
    expect(replay(pebbles, [[0, { take: 2 }]], { config: { pebbles: 2 } }).result).toEqual({ winner: 0, reason: 'last-pebble' });
  });
});
