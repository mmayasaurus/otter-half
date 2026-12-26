import { describe, expect, it } from 'vitest';
import { IllegalMoveError, fuzzSelfPlay, otherSeat, replay } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import {
  CLASSIC, LINES, captureBetween, cellOf, decode, encode, extendPath, featsOf, game, legalMoves, movers, nameOf, newState, nextLandings, pieceAt, position, rowOf, squareOf, whyNot,
  type CkMove, type CkRules, type CkState,
} from './rules';

const LOSE: CkRules = { capture: 'must', goal: 'lose' };
const RELAXED: CkRules = { capture: 'may', goal: 'win' };
const mv = (code: string): CkMove => decode(code);
const codes = (s: CkState, seat: Seat = s.turn): string[] => legalMoves(s, seat).map((m) => encode(m));
const play = (s: CkState, line: string): CkState => line.trim().split(/\s+/).reduce((at, c) => game.apply(at, mv(c), at.turn).state, s);
const start = (firstSeat: Seat = 0, rules = CLASSIC): CkState => newState(rules, firstSeat);
const count = (cells: string, letters: string): number => [...cells].filter((c) => letters.includes(c)).length;

const C1 = position({ a: [1, 9], b: [14, 22, 23, 32] }, 0);
const C2 = position({ a: [1, 12], b: [6, 15, 16, 32] }, 0);
const C3 = position({ a: [22], b: [19, 26, 27, 32] }, 0);
const C3k = position({ A: [22], b: [19, 26, 27, 32] }, 0);

const G1 = `10-14 23-18 14x23 26x19 6-10 30-26 11-16 21-17 16x23x30 24-20 30x21x14 22-17 14x21 31-26 7-11 29-25 21x30x23 27x18 10-14 32-27
  14x23x32 20-16 11x20 28-24 20x27`;
const G2 = `10-14 22-18 11-15 18x11 7x16 24-20 2-7 20x11x2 9-13 2x9x18 8-11 23-19 1-6 18-23 13-17 21x14 3-7 23-18 4-8 27-24 11-15 18x11x2x9
  12-16 19x12x3`;
const E5 = `2-6 32-28 1-5 31-27 6-10 27-24 10-6 28-32 6-10 32-27 10-6 24-19 5-1 19-15 6-9 15-18 1-5 27-23 9-13 18-15 5-1 23-19 13-17 19-24 1-6
  15-11 6-10 11-16 17-14 16-11 10-6 24-28 6-1 11-15 14-17 28-32 17-22 32-28 22-25 28-24 1-5 24-27 25-30 27-24 30-26 24-19 26-30 19-16 30-26
  15-11 26-22 11-15 22-25 15-10 25-21 16-19 21-17 19-16 17-22 16-11 22-25 11-15 25-21 10-7 5-1 7-11 1-5 11-16 21-17 16-11 17-13 11-16 5-1
  16-20 13-17 20-16 17-21 16-12 21-25 15-10`;

describe('squares', () => {
  it('maps the table of the spec', () => {
    const rows: [number, number, string][] = [
      [1, 62, 'g1'], [4, 56, 'a1'], [5, 55, 'h2'], [11, 42, 'c3'], [12, 40, 'a3'], [15, 35, 'd4'], [21, 23, 'h6'], [22, 21, 'f6'], [29, 7, 'h8'], [32, 1, 'b8'],
    ];
    for (const [s, cell, name] of rows) expect([s, cellOf(s), nameOf(s)]).toEqual([s, cell, name]);
  });
  it('is one to one, and light cells are nothing', () => {
    const dark = new Set<number>();
    for (let s = 1; s <= 32; s++) {
      expect(squareOf(cellOf(s))).toBe(s);
      dark.add(cellOf(s));
    }
    for (let c = 0; c < 64; c++) if (!dark.has(c)) expect(squareOf(c)).toBeNull();
    expect(dark.size).toBe(32);
  });
  it('knows what lies between two landings', () => {
    expect(captureBetween(9, 18)).toBe(14);
    expect(captureBetween(9, 14)).toBeNull();
    expect(captureBetween(4, 11)).toBe(8);
  });
});

describe('moves', () => {
  it('starts with seven', () => {
    expect(codes(start(0)).sort()).toEqual('9-13 9-14 10-14 10-15 11-15 11-16 12-16'.split(' ').sort());
    expect(codes(start(1)).sort()).toEqual('21-17 22-17 22-18 23-18 23-19 24-19 24-20'.split(' ').sort());
  });
  it('grows the known move tree from both seats', () => {
    const tree = (s: CkState, depth: number): number =>
      depth === 0 ? 1 : legalMoves(s, s.turn).reduce((n, m) => n + tree(game.apply(s, m, s.turn).state, depth - 1), 0);
    for (const seat of [0, 1] as const) expect([1, 2, 3, 4, 5, 6].map((d) => tree(start(seat), d))).toEqual([7, 49, 302, 1469, 7361, 36768]);
  }, 60_000);

  const table: [string, CkState, string][] = [
    ['C1 fork', C1, '9x18x25 9x18x27'],
    ['C2 no duty to take most', C2, '1x10x19 12x19'],
    ['C3 crown ends the move', C3, '22x31'],
    ['C3k a king carries on', C3k, '22x31x24x15'],
    ['C4 two routes', position({ a: [2], b: [6, 7, 14, 15, 22, 23] }, 0), '2x9x18x25 2x9x18x27 2x11x18x25 2x11x18x27'],
    ['C5 round trip', position({ A: [6], b: [9, 10, 17, 18, 32] }, 0), '6x13x22x15x6 6x15x22x13x6'],
    ['C6 king', position({ A: [15], b: [10, 11, 18, 19] }, 0), '15x22 15x24 15x6 15x8'],
    ['C6 man', position({ a: [15], b: [10, 11, 18, 19] }, 0), '15x22 15x24'],
    ['C7 men do not jump back', position({ a: [14], b: [9, 10, 32] }, 0), '14-17 14-18'],
    ['C8 crown by a step', position({ a: [25], b: [12] }, 0), '25-29 25-30'],
  ];
  it.each(table)('%s', (_name, s, expected) => {
    expect(codes(s).sort()).toEqual(expected.split(' ').sort());
  });
  it('C2: the shorter capture takes one', () => {
    expect(play(C2, '12x19').taken).toEqual([1, 0]);
  });
  it('C3: crowned and stopped; a king goes round', () => {
    const man = play(C3, '22x31');
    expect(man.cells[30]).toBe('A');
    expect([19, 27, 32].map((s) => man.cells[s - 1])).toEqual(['b', 'b', 'b']);
    expect([man.taken, man.crowned]).toEqual([[1, 0], [1, 0]]);
    const king = play(C3k, '22x31x24x15');
    expect([king.taken, king.crowned, king.best]).toEqual([[3, 0], [0, 0], [3, 0]]);
  });
  it.each(['6x13x22x15x6', '6x15x22x13x6'])('C5: %s comes home', (code) => {
    const end = play(position({ A: [6], b: [9, 10, 17, 18, 32] }, 0), code);
    expect(end.taken).toEqual([4, 0]);
    expect(end.cells).toBe('.....A.........................b');
  });
  it('C8: a crowning step resets the quiet count', () => {
    const end = play(position({ a: [25], b: [12] }, 0), '25-30');
    expect([end.cells[29], end.quiet]).toEqual(['A', 0]);
  });
});

describe('endings', () => {
  it('E1: nowhere to move', () => {
    const at = { a: [3, 4], b: [12] };
    expect(play(position(at, 0), '4-8').over).toEqual({ kind: 'win', winner: 0, reason: 'blocked' });
    expect(play(position(at, 0, LOSE), '4-8').over).toEqual({ kind: 'win', winner: 1, reason: 'blocked' });
  });
  it('E2: the last piece', () => {
    const at = { a: [18], b: [23] };
    const end = play(position(at, 0), '18x27');
    expect(end.over).toEqual({ kind: 'win', winner: 0, reason: 'cleared' });
    expect(game.outcome(end)).toEqual({ kind: 'win', winner: 0, reason: 'every piece taken', margin: 1 });
    expect([game.toMove(end), end.turn]).toEqual([null, 0]);
    const lose = play(position(at, 0, LOSE), '18x27');
    expect(game.outcome(lose)).toEqual({ kind: 'win', winner: 1, reason: 'every piece taken', margin: 1 });
    expect(game.scores?.(lose)).toEqual([0, 1]);
  });
  it('E3: the same position three times', () => {
    const seven = play(position({ A: [1], B: [32] }, 0), '1-6 32-27 6-1 27-32 1-6 32-27 6-1');
    expect(seven.over).toBeNull();
    const end = play(seven, '27-32');
    expect(game.outcome(end)).toEqual({ kind: 'draw', reason: 'same position three times' });
  });
  it('E4: a man move starts the count again', () => {
    const s = play(position({ A: [1], a: [12], B: [32] }, 0), '1-6 32-27 12-16');
    expect([s.quiet, s.trail.length]).toEqual([0, 1]);
  });
  it('E5: forty quiet moves each', () => {
    const moves = E5.trim().split(/\s+/);
    expect(moves).toHaveLength(80);
    const before = play(position({ A: [1, 2], B: [31, 32] }, 0), moves.slice(0, 79).join(' '));
    expect([before.over, before.quiet]).toEqual([null, 79]);
    expect(game.outcome(play(before, moves[79]!))).toEqual({ kind: 'draw', reason: 'forty quiet moves each' });
  });
});

/** Plies (1-based) before which the table would play the only move. */
function forcedPlies(line: string): number[] {
  let s = start();
  return line.trim().split(/\s+/).flatMap((code, i) => {
    const forced = game.forced!(s, s.turn);
    if (forced) expect(encode(forced)).toBe(code);
    s = play(s, code);
    return forced ? [i + 1] : [];
  });
}

describe('whole games', () => {
  it('K1: the compulsory reply', () => {
    const s = play(start(), '11-15 22-18');
    expect(codes(s)).toEqual(['15x22']);
    expect(game.forced!(s, 0)).toEqual({ path: [15, 22] });
    const next = play(s, '15x22');
    expect(codes(next).sort()).toEqual(['25x18', '26x17']);
    expect(game.forced!(next, 1)).toBeNull();
    const relaxed = play(start(0, RELAXED), '11-15 22-18');
    expect(codes(relaxed).sort()).toEqual('15x22 7-11 8-11 9-13 9-14 10-14 12-16 15-19'.split(' ').sort());
    expect(codes(relaxed)[0]).toBe('15x22');
  });
  it('never plays a last move for anyone', () => {
    const s = position({ a: [18], b: [23] }, 0);
    expect(codes(s)).toHaveLength(1);
    expect(game.forced!(s, 0)).toBeNull();
    expect(game.forced!(C3k, 0)).toBeNull();
    expect(game.forced!(C3, 1)).toBeNull();
  });
  it('G1: cleared', () => {
    const s = play(start(), G1);
    expect(s).toMatchObject({
      ply: 25, cells: 'aaaaa..aa..a..............a....A', made: [13, 12], taken: [12, 2], takenKings: [0, 1], crowned: [2, 0], best: [2, 1], low: [0, 10],
      over: { kind: 'win', winner: 0, reason: 'cleared' },
    });
    expect(featsOf(s)).toEqual([]);
    expect(forcedPlies(G1)).toEqual([3, 13, 18, 24]);
    expect(replay(game, CLASSIC, 'seed', 0, G1.trim().split(/\s+/).map(mv))).toEqual(s);
  });
  it('G2: blocked', () => {
    const s = play(start(), G2);
    expect(s).toMatchObject({
      ply: 24, cells: '..B.a...B....b.........bbb.bbbbb', made: [12, 12], taken: [1, 11], takenKings: [0, 0], crowned: [0, 2], best: [1, 3], low: [10, 0],
      over: { kind: 'win', winner: 1, reason: 'blocked' },
    });
    expect(featsOf(s).map((f) => f.id)).toEqual(['chain', 'hemmed-in', 'safe-crowns']);
    expect(featsOf(s)[0]).toEqual({ id: 'chain', line: 'A triple jump', seat: 1, feed: true });
    expect(forcedPlies(G2)).toEqual([4, 16]);
  });
});

describe('feats', () => {
  const won = (extra: Partial<CkState>): CkState => ({ ...play(position({ a: [18], b: [23] }, 0), '18x27'), ...extra });
  it('tells a comeback and the last piece', () => {
    expect(featsOf(won({ low: [4, 0] })).map((f) => f.line)).toEqual(['Came back from 4 pieces behind', 'One piece left, and it was enough']);
  });
  it('gives a tied chain to the winner, a level one to dark', () => {
    expect(featsOf(won({ best: [4, 4] }))[0]).toMatchObject({ line: 'Jumped 4 in one go', seat: 0 });
    expect(featsOf(won({ best: [3, 3], first: 1, over: { kind: 'draw', reason: 'quiet' } }))).toEqual([{ id: 'chain', line: 'A triple jump', seat: 1, feed: true }]);
  });
  it('has nothing to say about an open game, and only chains in Giveaway', () => {
    expect(featsOf(start())).toEqual([]);
    expect(featsOf(won({ rules: LOSE, low: [4, 4], best: [3, 0] })).map((f) => f.id)).toEqual(['chain']);
  });
});

describe('routes', () => {
  it('stops at a fork and runs on without one', () => {
    const fork = legalMoves(C1, 0);
    expect(nextLandings(fork, [9])).toEqual([18]);
    expect(extendPath(fork, [9, 18])).toEqual({ path: [9, 18], complete: false });
    expect(nextLandings(fork, [9, 18])).toEqual([25, 27]);
    expect(extendPath(fork, [9, 18, 25])).toEqual({ path: [9, 18, 25], complete: true });
    expect(extendPath(legalMoves(C3k, 0), [22, 31])).toEqual({ path: [22, 31, 24, 15], complete: true });
    expect(movers(legalMoves(C2, 0))).toEqual([1, 12]);
  });
});

function thrown(run: () => unknown): string {
  try {
    run();
  } catch (err) {
    expect(err).toBeInstanceOf(IllegalMoveError);
    return (err as Error).message;
  }
  throw new Error('nothing was thrown');
}
const refusal = (s: CkState, path: number[], seat: Seat = s.turn): string => thrown(() => game.apply(s, { path }, seat));
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(Object.freeze(value)).forEach(freeze);
  return value;
}

describe('contract', () => {
  it('is Classic when the match says nothing about the rules', () => {
    const bare = game.setup({} as CkRules, { seed: 's', n: 0 }, { firstSeat: 0 });
    expect(bare).toEqual(start());
    expect(game.setup(RELAXED, { seed: 's', n: 0 }, { firstSeat: 0 }).rules).toEqual(RELAXED);
  });
  it('refuses with a sentence', () => {
    const k1 = play(start(), '11-15 22-18');
    expect(refusal(start(), [21, 17], 1)).toBe(LINES.notYet);
    expect(refusal(C1, [9, 18])).toBe(LINES.goesOn);
    expect(refusal(C3, [22, 31, 24])).toBe(LINES.crownStops);
    expect(refusal(k1, [9, 13])).toBe(LINES.mustJump);
    expect(refusal(start(), [11, 99])).toBe(LINES.light);
    expect(refusal(start(), [11])).toBe(LINES.nowhere);
    expect(refusal(start(), [21, 17])).toBe(LINES.theirs);
    expect(refusal(start(), [14, 17])).toBe(LINES.pickFirst);
    expect(refusal(play(start(), G1), [1, 6])).toBe(LINES.over);
  });
  it('explains every kind of tap', () => {
    const s = play(start(), '11-15 22-18');
    expect(whyNot(s, 0, null, null)).toBe(LINES.light);
    expect(whyNot(s, 0, 9, null)).toBe(LINES.mustOne);
    expect(whyNot(C2, 0, 1, null)).toBeNull();
    expect(whyNot(position({ a: [1, 12, 28], b: [6, 15, 16, 32] }, 0), 0, 28, null)).toBe(LINES.mustSome);
    expect(whyNot(start(), 0, 1, null)).toBe(LINES.boxed);
    expect(whyNot(start(), 0, 22, null)).toBe(LINES.theirs);
    expect(whyNot(start(), 0, 17, null)).toBe(LINES.pickFirst);
    expect(whyNot(C1, 0, 6, 18, true)).toBe(LINES.fork);
    expect(whyNot(C1, 0, 13, 9)).toBe(LINES.hasJump);
    const open = position({ a: [15], b: [18, 22, 32] }, 0);
    expect(whyNot(open, 0, 10, 15)).toBe(LINES.backwards);
    expect(whyNot(open, 0, 18, 15)).toBe(LINES.noRoom);
    expect(whyNot(open, 0, 26, 15)).toBe(LINES.tooFar);
    expect(whyNot(open, 0, 16, 15)).toBe(LINES.tooFar);
    expect(whyNot(open, 0, 19, 15)).toBeNull();
  });
  it('explains nothing about legal moves, and leaves the state alone', () => {
    let s = freeze(start());
    for (const code of G2.trim().split(/\s+/)) {
      for (const m of legalMoves(s, s.turn)) {
        expect(game.explainIllegal!(s, m, s.turn)).toBeNull();
        expect(decode(encode(m))).toEqual(m);
      }
      const next = game.apply(s, mv(code), s.turn);
      for (const e of next.events) expect(game.describe(e, ['Sam', 'Robin']).length).toBeGreaterThan(5);
      s = freeze(next.state);
    }
  });
  it('agrees with the list of legal moves about every short path', () => {
    for (const s of [C1, C2, C3, C3k, start(), play(start(0, RELAXED), '11-15 22-18')]) {
      const legal = new Set(codes(s));
      for (let a = 1; a <= 32; a++) {
        for (let b = 1; b <= 32; b++) {
          const m = { path: [a, b] };
          expect(game.explainIllegal!(s, m, 0) === null, `${a}-${b}`).toBe(legal.has(encode(m)));
        }
      }
    }
  });
  it.each(['', '11', '0-5', '11-33', '11-x', '1.5-6', 'abc', '11 - 15'])('does not read %j as a move', (text) => {
    expect(() => decode(text)).toThrow();
  });
  it('writes the log', () => {
    const names: [string, string] = ['Sam', 'Robin'];
    const say = (s: CkState, code: string): string[] => game.apply(s, mv(code), s.turn).events.map((e) => game.describe(e, names));
    expect(say(start(), '11-15')).toEqual(['Sam slides c3 to d4.']);
    expect(say(play(start(), '11-15 22-18'), '15x22')).toEqual(['Sam jumps from d4 to f6 and takes a piece.']);
    expect(say(C1, '9x18x25')[0]).toBe('Sam jumps two in a row, g3 to e5 to g7.');
    expect(say(C3, '22x31')[1]).toBe("Sam's piece gets its crown.");
    expect(say(position({ a: [18], B: [23] }, 0), '18x27')).toEqual(['Sam jumps from e5 to c7 and takes a crowned piece.', 'Robin has no pieces left.']);
  });
});

describe('Head Start', () => {
  it('takes men from the other seat', () => {
    const ten = newState(CLASSIC, 0, { optionId: 'ten', forSeat: 1 });
    expect([ten.cells[1], ten.cells[2], count(ten.cells, 'a'), count(ten.cells, 'b')]).toEqual(['.', '.', 10, 12]);
    expect(codes(ten)).toHaveLength(7);
    expect(ten.given).toEqual({ seat: 0, count: 2 });
    const other = newState(CLASSIC, 0, { optionId: 'ten', forSeat: 0 });
    expect([other.cells[30], other.cells[29], count(other.cells, 'b')]).toEqual(['.', '.', 10]);
    const eleven = newState(CLASSIC, 0, { optionId: 'eleven', forSeat: 0 });
    expect([eleven.cells[30], count(eleven.cells, 'b')]).toEqual(['.', 11]);
    expect('given' in start()).toBe(false);
  });
});

function invariant(s: CkState): void {
  expect(count(s.cells, 'aA') + s.taken[1]).toBe(12);
  expect(count(s.cells, 'bB') + s.taken[0]).toBe(12);
  for (let q = 1; q <= 32; q++) {
    const piece = pieceAt(s.cells, q);
    if (piece && !piece.king) expect(rowOf(q)).not.toBe(piece.seat === 0 ? 7 : 0);
  }
  expect(s.trail.length).toBe(s.quiet + 1);
  expect(s.made[0] + s.made[1]).toBe(s.ply);
  expect(game.toMove(s) === null).toBe(s.over !== null);
  if (!s.over) expect(legalMoves(s, s.turn).length).toBeGreaterThan(0);
  expect(legalMoves(s, otherSeat(s.turn))).toEqual([]);
}

describe('fuzz', () => {
  it.each([
    ['Classic', CLASSIC, 500, 400], ['Giveaway', LOSE, 200, 400], ['Relaxed', RELAXED, 200, 1000],
  ] as const)('%s', (_name, rules, games, maxCommits) => {
    const r = fuzzSelfPlay(game, { games, rules, seed: 'ck-fuzz', maxCommits, invariant });
    expect(r.finished).toBe(games);
  }, 240_000);
});
