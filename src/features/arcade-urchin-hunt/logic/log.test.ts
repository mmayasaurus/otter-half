import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { boardFor, generatePool } from './layout';
import { bothWoke, isPoolMove, liveTideMs, openedShare, replayPool, replayStored, sinceSeen, tideMs, type LoggedMove, type PoolMove } from './log';
import { drawn } from './fixtures';
import { cellsOf } from './grid';
import type { Who } from './pool';
import { SPECS, TIDE_GAP_CAP_MS } from './spec';

const at = (id: string, by: Who, move: PoolMove): LoggedMove => ({ id, by, move });
const dips = (id: string, by: Who, c: number[], t = 0): LoggedMove => at(id, by, { t: 'd', c, at: t });
const kelp = (id: string, by: Who, c: number, on: boolean, t = 0): LoggedMove => at(id, by, { t: 'k', c, on, at: t });
const board = drawn(['...*.', '.....', '...*.']);

function randomLog(seed: number): { moves: LoggedMove[]; pool: { seed: number; first: number; gen: number } } {
  const r = rng(seed).fork('log');
  const first = r.int(0, 119);
  const pool = { seed, first, gen: generatePool(SPECS.m, seed, first).gen };
  const moves = [dips('m000', 1, [first], 1000)];
  for (let i = 1; i < 60; i++) {
    const id = `m${String(i).padStart(3, '0')}`;
    const by: Who = r.chance(0.5) ? 1 : 2;
    const t = 1000 + r.int(0, 900_000);
    moves.push(r.chance(0.4) ? kelp(id, by, r.int(0, 119), r.chance(0.7), t) : dips(id, by, [r.int(0, 119)], t));
  }
  return { moves, pool };
}

describe('replayPool', () => {
  it('gives the same board for any arrival order and with every dip doubled', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { moves, pool } = randomLog(seed);
      const want = replayStored(SPECS.m, pool, moves);
      const r = rng(seed).fork('shuffle');
      expect(replayStored(SPECS.m, pool, r.shuffle(moves.slice()))).toEqual(want);
      const doubled = moves.flatMap((m) => (m.move.t === 'd' ? [m, { ...m, id: `${m.id}x`, by: (3 - m.by) as Who }] : [m]));
      const again = replayStored(SPECS.m, pool, r.shuffle(doubled));
      expect(again.state).toEqual(want.state);
      expect(again.openedAt).toEqual(want.openedAt);
    }
  });
  it('open and ouched cells do not depend on who went first', () => {
    const { moves, pool } = randomLog(77);
    const reversed = moves.map((m, i) => ({ ...m, id: `r${String(999 - i)}` }));
    const a = replayStored(SPECS.m, pool, moves).state;
    const b = replayStored(SPECS.m, pool, reversed).state;
    expect(b.open).toEqual(a.open);
    expect(b.ouch).toEqual(a.ouch);
  });
  it('credits the first opener by id', () => {
    const r = replayPool(board.spec, board, [dips('b', 2, [7]), dips('a', 1, [7]), dips('c', 2, [0])]);
    expect(r.state.openedBy[7]).toBe(1);
    expect(r.openedAt[7]).toBe('a');
    expect(r.state.openedBy[0]).toBe(2);
    expect(openedShare(r.state)).toEqual([1, 8]);
    expect(r.last).toBe('c');
  });
  it('the highest id decides about kelp; opened and ouched cells drop it', () => {
    const moves = [kelp('a', 1, 3, true), kelp('c', 1, 13, true), kelp('b', 2, 13, true), kelp('d', 2, 8, true), kelp('e', 1, 8, false), kelp('f', 1, 6, true)];
    const r = replayPool(board.spec, board, moves);
    expect(r.state.kelp[3]).toBe(1);
    expect(r.state.kelp[13]).toBe(1);
    expect(r.state.kelp[8]).toBe(0);
    const later = replayPool(board.spec, board, [...moves, dips('0', 2, [0, 3])]);
    expect(later.state.kelp[6]).toBe(0);
    expect(later.state.kelp[3]).toBe(0);
    expect(cellsOf(later.state.ouch)).toEqual([3]);
  });
  it('ignores cells that are not on the board', () => {
    const r = replayPool(board.spec, board, [dips('a', 1, [-4, 99]), kelp('b', 1, 200, true)]);
    expect(cellsOf(r.state.open)).toEqual([]);
  });
  it('matches the board the four stored numbers describe', () => {
    const { pool, moves } = randomLog(5);
    expect(replayPool(SPECS.m, boardFor(SPECS.m, pool.seed, pool.first, pool.gen), moves)).toEqual(replayStored(SPECS.m, pool, moves));
  });
});

describe('tide time', () => {
  const log = [dips('a', 1, [1], 1_000), dips('c', 1, [2], 90_000), dips('b', 2, [3], 4_000), kelp('d', 2, 9, true, 90_000)];
  it('caps every gap at 20 seconds and sorts by time, not id', () => {
    expect(tideMs(log)).toBe(3_000 + TIDE_GAP_CAP_MS + 0);
    expect(tideMs([...log].reverse())).toBe(tideMs(log));
    expect(tideMs([])).toBe(0);
    expect(tideMs([log[0]!])).toBe(0);
  });
  it('the shown clock parks after 20 idle seconds', () => {
    expect(liveTideMs(log, 95_000)).toBe(28_000);
    expect(liveTideMs(log, 110_000)).toBe(43_000);
    expect(liveTideMs(log, 9_000_000)).toBe(43_000);
    expect(liveTideMs(log, 0)).toBe(23_000); // a clock that runs behind never subtracts
    expect(liveTideMs([], 5)).toBe(0);
  });
});

describe('while you were away', () => {
  it('counts only what the partner did after the last move I saw', () => {
    const moves = [dips('a', 1, [7]), dips('b', 2, [8]), dips('c', 2, [0]), kelp('d', 2, 3, true), kelp('e', 1, 13, true), dips('f', 1, [4])];
    const r = replayPool(board.spec, board, moves);
    expect(sinceSeen(r, moves, 'b', 2)).toEqual({ cells: [0, 1, 2, 5, 6, 10, 11, 12], kelp: 1 });
    expect(sinceSeen(r, moves, 'f', 2)).toEqual({ cells: [], kelp: 0 });
    expect(sinceSeen(r, moves, '', 1).cells).toEqual([4, 7]);
  });
  it('knows when both partners woke urchins', () => {
    const one = [dips('a', 1, [3]), dips('b', 2, [7])];
    expect(bothWoke(replayPool(board.spec, board, one), one)).toBe(false);
    const two = [...one, dips('c', 2, [13])];
    expect(bothWoke(replayPool(board.spec, board, two), two)).toBe(true);
  });
});

describe('isPoolMove', () => {
  it('accepts moves and refuses anything else', () => {
    expect(isPoolMove({ t: 'd', c: [1, 2], at: 5 })).toBe(true);
    expect(isPoolMove({ t: 'k', c: 1, on: false, at: 5 })).toBe(true);
    for (const bad of [null, 3, {}, { t: 'd', c: 1, at: 5 }, { t: 'k', c: 1, at: 5 }, { t: 'd', c: ['x'], at: 1 }, { t: 'd', c: [1] }]) expect(isPoolMove(bad)).toBe(false);
  });
});
