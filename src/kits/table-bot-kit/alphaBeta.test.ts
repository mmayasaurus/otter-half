import { afterEach, describe, expect, it, vi } from 'vitest';
import { rng } from '@/core/gamekit/rng';
import { DECISIVE, WIN } from './types';
import type { BotSpec, LevelTuning, Ranked, Seat, TableGame } from './types';
import { decide, moveKey } from './decide';
import { alphaBeta } from './strategies/alphaBeta';
import { endlessScore, fakeClock, fixtures, makeEndless } from './testing';
import type { EndlessMove, EndlessState, NimState, TicState } from './testing';
import { flat, nimSpec, pile, tic, ticSpec } from './testkit';

vi.setConfig({ testTimeout: 30_000 }); // real searches, on a machine that may be very busy

afterEach(() => vi.restoreAllMocks());

/** Run a search to the end and return the raw ranked list. */
function rankedBy<S, M>(game: TableGame<S, M, any, any>, options: Parameters<typeof alphaBeta<S, M>>[0], view: S, seat: Seat,
  patch: Partial<LevelTuning>, now: () => number = () => 0): Ranked<M> {
  const tune = flat(patch).surge;
  const job = alphaBeta<S, M>(options).begin({ game, view, seat, level: 'surge', tune, rng: () => 0, now, deadline: now() + tune.timeBoxMs });
  while (!job.step(Infinity));
  return job.result();
}

/** Plain minimax with the same scoring and no pruning, from the point of view of the seat to move. */
function solve<S, M>(game: TableGame<S, M, any, any>, s: S, memo = new Map<string, number>()): number {
  const key = JSON.stringify(s);
  const known = memo.get(key);
  if (known !== undefined) return known;
  const mover = game.toMove(s) as Seat;
  const later = (v: number) => (v > 0 ? v - 1 : v < 0 ? v + 1 : 0); // one ply further away
  const best = Math.max(...game.legalMoves(s, mover).map((m) => {
    const next = game.apply(s, m, mover).state as S;
    const out = game.outcome(next);
    if (out) return out.kind === 'win' ? (out.winner === mover ? WIN - 1 : 1 - WIN) : 0;
    const v = solve(game, next, memo);
    return later(game.toMove(next) === mover ? v : -v);
  }));
  memo.set(key, best);
  return best;
}

describe('forced results', () => {
  it('takes the winning pebbles and stops deepening', () => {
    const d = decide(nimSpec(9), pile(7), 0, 'surge', 's');
    expect(d.move.take).toBe(3);
    expect(d.info.top[0]).toEqual({ key: '3', score: WIN - 3 });
    expect(d.info.depth).toBe(3);
  });
  it('knows a lost pile, and plays the longest loss', () => {
    const d = decide(nimSpec(9), pile(8), 0, 'surge', 's');
    expect(d.info.top[0]!.score).toBe(-(WIN - 4));
    expect(d.info.depth).toBe(4);
    expect(d.info.timedOut).toBe(false);
  });
  it('solves the tic-tac-toe vectors', () => {
    const play = (depth: number, s: TicState) => decide(ticSpec(flat({ depth })), s, 0, 'surge', 'v');
    expect(play(4, tic([0, 1], [3, 4])).move.cell).toBe(2);
    expect(play(4, tic([0, 8], [3, 4])).move.cell).toBe(5);
    const fork = play(3, tic([0, 4], [1, 8]));
    expect([3, 6]).toContain(fork.move.cell);
    expect(fork.info.top[0]!.score).toBeGreaterThanOrEqual(DECISIVE);
  });
});

describe('oracle', () => {
  it('agrees with exhaustive minimax on 300 tic-tac-toe positions', () => {
    const g = fixtures.ticTacToe;
    const r = rng('oracle');
    const memo = new Map<string, number>();
    let checked = 0;
    while (checked < 300) {
      let s = g.setup({}, { seed: 'x', n: 0 }, { firstSeat: 0 });
      const plies = r.int(3, 8);
      for (let i = 0; i < plies && !g.outcome(s); i++) s = g.apply(s, r.pick(g.legalMoves(s, s.turn)), s.turn).state;
      if (g.outcome(s)) continue;
      const best = rankedBy(g, { evaluate: () => 0 }, s, s.turn, { depth: 9 }).moves[0]!;
      expect(best.score).toBe(solve(g, s, memo));
      checked += 1;
    }
  });
  it('handles two plies in a row by the same seat', () => {
    const g = fixtures.bonusTurn;
    for (let n = 1; n <= 14; n++) {
      for (const seat of [0, 1] as const) {
        const s: NimState = pile(n, seat);
        const best = rankedBy(g, { evaluate: () => 0 }, s, seat, { depth: 16 }).moves[0]!;
        expect(best.score, `pile ${n}`).toBe(solve(g, s));
      }
    }
  });
  it('keeps every score inside the root margin exact, and bounds the rest', () => {
    const g = fixtures.endless;
    const r = rng('margin');
    for (let k = 0; k < 40; k++) {
      const view: EndlessState = { path: r.uint32(), turn: k % 2 === 0 ? 0 : 1 };
      const full = rankedBy(g, { evaluate: endlessScore }, view, view.turn, { depth: 3, blunderSpan: 1e9 });
      const cut = rankedBy(g, { evaluate: endlessScore }, view, view.turn, { depth: 3, blunderSpan: 60 });
      expect(full.moves.every((m) => m.exact)).toBe(true);
      const truth = new Map(full.moves.map((m) => [m.move.way, m.score]));
      for (const m of cut.moves) {
        if (m.exact) expect(m.score).toBe(truth.get(m.move.way));
        else expect(m.score).toBeGreaterThanOrEqual(truth.get(m.move.way)!);
        if (truth.get(m.move.way)! > full.moves[0]!.score - 60) expect(m.exact).toBe(true);
      }
      expect(cut.nodes).toBeLessThanOrEqual(full.nodes);
    }
  });
});

describe('budgets', () => {
  const endless = (levels: BotSpec<EndlessState, EndlessMove>['levels'], onApply?: () => void): BotSpec<EndlessState, EndlessMove> => ({
    game: makeEndless(onApply), strategy: alphaBeta({ evaluate: endlessScore }), levels,
  });
  const at: EndlessState = { path: 5, turn: 0 };

  it('answers inside the time box', () => {
    const c = fakeClock();
    const d = decide(endless(flat({ depth: 40, timeBoxMs: 50 }), () => c.advance(0.01)), at, 0, 'surge', 's', { now: c.now });
    expect(d.info.timedOut).toBe(true);
    expect(d.info.depth).toBeGreaterThanOrEqual(1);
    expect(c.now()).toBeLessThanOrEqual(55);
  });
  it('checks the clock between candidates when a game is slow', () => {
    const c = fakeClock();
    const d = decide(endless(flat({ depth: 40, timeBoxMs: 50 }), () => c.advance(2)), at, 0, 'surge', 's', { now: c.now });
    expect(d.info.depth).toBeGreaterThanOrEqual(1);
    expect(c.now()).toBeLessThanOrEqual(80);
  });
  it('always finishes the first look, even with no time at all', () => {
    const d = decide(endless(flat({ depth: 40, timeBoxMs: 20 })), at, 0, 'surge', 's', { now: fakeClock({ perReadMs: 100 }).now });
    expect(d.info.depth).toBe(1);
    expect(d.info.timedOut).toBe(true);
  });
  it('stops at the node cap with the same answer every time', () => {
    const levels = flat({ depth: 40, maxNodes: 5000 });
    const a = decide(endless(levels), at, 0, 'surge', 's', { now: () => 0 });
    const b = decide(endless(levels), at, 0, 'surge', 's', { now: fakeClock({ perReadMs: 0.5 }).now });
    expect(a.info.nodes).toBeLessThanOrEqual(5256);
    expect(a.info.timedOut).toBe(false);
    expect(b.info.timedOut).toBe(false);
    expect(b.move).toEqual(a.move);
  });
  it('works in slices without changing the result', () => {
    const tune = flat({ depth: 4 }).surge;
    const strategy = alphaBeta<EndlessState, EndlessMove>({ evaluate: endlessScore });
    const ctx = { game: fixtures.endless, view: at, seat: 0 as const, level: 'surge' as const, tune, rng: () => 0, now: () => 0, deadline: 1e9 };
    const sliced = strategy.begin(ctx);
    let steps = 1;
    while (!sliced.step(-1)) steps += 1;
    const whole = strategy.begin(ctx);
    expect(whole.step(Infinity)).toBe(true);
    expect(steps).toBe(24); // six candidates in each of four iterations
    expect(sliced.result()).toEqual(whole.result());
  });
});

describe('options', () => {
  it('restricts candidates with order, and ignores an empty answer', () => {
    const only = (list: number[]) => alphaBeta<TicState, { cell: number }>({
      evaluate: () => 0, order: (_s, moves) => moves.filter((m) => list.includes(m.cell)),
    });
    const spec = ticSpec(flat({ depth: 1 }));
    for (let i = 0; i < 20; i++) expect(decide({ ...spec, strategy: only([4]) }, tic([], []), 0, 'surge', `o${i}`).move.cell).toBe(4);
    expect(rankedBy(fixtures.ticTacToe, { evaluate: () => 0, order: () => [] }, tic([], []), 0, { depth: 1 }).moves).toHaveLength(9);
  });
  it('counts a broken evaluation as 0 and says so once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = rankedBy(fixtures.nim, { evaluate: () => NaN }, pile(12), 0, { depth: 2 });
    expect(r.moves.map((m) => m.score)).toEqual([0, 0, 0]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('never mistakes a huge evaluation for a forced win', () => {
    const r = rankedBy(fixtures.nim, { evaluate: (_s, seat) => (seat === 0 ? 1e12 : -1e12) }, pile(30), 0, { depth: 3 });
    expect(r.moves[0]!.score).toBeLessThan(DECISIVE);
    expect(r.depth).toBe(3);
  });
  it('values a draw from the searching seat’s side', () => {
    const last = tic([0, 1, 5, 6], [2, 3, 4, 8]); // one square left, and it draws
    for (const drawScore of [30, -30]) {
      expect(rankedBy(fixtures.ticTacToe, { evaluate: () => 0, drawScore }, last, 0, { depth: 3 }).moves[0]!.score).toBe(drawScore);
    }
    const two = { ...tic([0, 1, 5], [2, 3, 4], 0), turn: 0 as Seat };
    const score = rankedBy(fixtures.ticTacToe, { evaluate: () => 0, drawScore: 30 }, two, 0, { depth: 9 }).moves[0]!.score;
    expect([30, solve(fixtures.ticTacToe, two)]).toContain(score);
  });
  it('treats a simultaneous phase as a leaf', () => {
    const base = fixtures.endless;
    const both: typeof base = { ...base, toMove: (s) => (s.path === 5 ? 0 : 'both') };
    const r = rankedBy(both, { evaluate: endlessScore }, at5, 0, { depth: 5, blunderSpan: 1e9 });
    for (const m of r.moves) expect(m.score).toBe(endlessScore(base.apply(at5, m.move, 0).state, 0));
  });
  const at5: EndlessState = { path: 5, turn: 0 };
});

// A capture race on one square: `line` is the value of each successive capture; stopping is always allowed.
interface Trade { line: number[]; turn: Seat; gain: [number, number]; calm: number }
type TradeMove = 'take' | 'rest';
const trade: TableGame<Trade, TradeMove, any, any> = {
  id: 'table-fixture-trade', version: 1,
  setup: (r) => ({ line: r.line, turn: 0, gain: [0, 0], calm: 0 }),
  toMove: (s) => s.turn,
  legalMoves: (s, seat) => (s.turn !== seat ? [] : s.line.length ? ['take', 'rest'] : ['rest']),
  apply(s, m, seat) {
    const gain: [number, number] = [...s.gain];
    if (m === 'take') gain[seat] += s.line[0]!;
    return { state: { line: m === 'take' ? s.line.slice(1) : s.line, turn: seat === 0 ? 1 : 0, gain, calm: m === 'rest' ? s.calm + 1 : 0 }, events: [] };
  },
  outcome: () => null,
  describe: () => 'trade',
};
describe('quiescence', () => {
  const evaluate = (s: Trade, seat: Seat) => (s.gain[seat] - s.gain[seat === 0 ? 1 : 0]) * 100;
  const view: Trade = { line: [3, 9], turn: 0, gain: [0, 0], calm: 0 }; // take a bishop, lose a queen
  const best = (o: Partial<Parameters<typeof alphaBeta<Trade, TradeMove>>[0]>) => rankedBy(trade, { evaluate, ...o }, view, 0, { depth: 1 }).moves;
  it('is fooled without it', () => {
    expect(best({})[0]).toMatchObject({ move: 'take', score: 300 });
  });
  it('reports a wide gap for an obvious move even when slips are narrow', () => {
    const r = rankedBy(trade, { evaluate }, { ...view, line: [9] }, 0, { depth: 2, blunderSpan: 80 }).moves;
    expect(r[0]).toMatchObject({ move: 'take', exact: true });
    expect(r[1]!.exact).toBe(false);
    expect(r[0]!.score - r[1]!.score).toBeGreaterThanOrEqual(300);
  });
  it('sees the recapture with noisy moves, and may stand pat', () => {
    const noisy = (_s: Trade, moves: TradeMove[]) => moves.filter((m) => m === 'take');
    expect(best({ noisy }).find((m) => m.move === 'take')!.score).toBe(-600);
    expect(rankedBy(trade, { evaluate, noisy }, { ...view, line: [3, 1, 9] }, 0, { depth: 1 }).moves[0])
      .toMatchObject({ move: 'take', score: 300 }); // the reply would lose nine, so the other side rests
  });
  it('sees it with a quiet test alone, and obeys maxQuiesce', () => {
    const quiet = (s: Trade) => s.line.length === 0 || s.calm > 0;
    expect(best({ quiet }).find((m) => m.move === 'take')!.score).toBe(-600);
    expect(best({ quiet, maxQuiesce: 0 }).find((m) => m.move === 'take')!.score).toBe(300);
  });
});

it('breaks ties between equal openings by seed', () => {
  const spec = ticSpec(flat({ depth: 1 }));
  const keys = new Set(Array.from({ length: 60 }, (_, i) => moveKey(spec.game, decide(spec, tic([], []), 0, 'surge', `t${i}`).move)));
  expect(keys.size).toBeGreaterThan(5);
});
