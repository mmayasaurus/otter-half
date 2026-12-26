import { describe, expect, it } from 'vitest';
import { bytesOf } from './board';
import { hintMove } from './bot';
import { applyMove, createState, isLegalMove, legalMoves } from './engine';
import { generateLevel } from './levels/generate';
import { hasLine } from './matches';
import { anyLegalMove, reshuffle } from './moves';
import { Stream } from './prng';
import { board, bruteForceMoves, cell, games, level, LONG, mv, unsettled } from './testkit';

describe('legal moves', () => {
  it('the quiet board has none', () => expect(legalMoves(board({}))).toEqual([]));

  it('agree with the brute-force oracle on hundreds of boards', LONG, () => {
    for (let n = 0; n < games(200, 500); n++) {
      const def = n % 2 ? level({ id: `open-${n}`, glasses: 4 + (n % 3) }) : generateLevel(n % 140, n);
      const state = createState(def, n);
      const moves = legalMoves(state);
      expect(moves).toEqual(bruteForceMoves(state));
      expect(moves).toEqual([...moves].sort((x, y) => x.a - y.a || x.b - y.b));
      for (const m of moves) expect(isLegalMove(state, { a: m.b, b: m.a })).toBe(true);
      expect(moves).toContainEqual(hintMove(state));
    }
  });
  it('a Moonstone swaps with any free glass, but not with an anchor or kelp', () => {
    const state = board({ '3,3': 'M.', '4,3': 'A.', '3,4': 'ak' });
    expect(isLegalMove(state, mv(3, 3, 2, 3))).toBe(true);
    expect(isLegalMove(state, mv(3, 3, 3, 2))).toBe(true);
    expect(isLegalMove(state, mv(3, 3, 4, 3))).toBe(false);
    expect(isLegalMove(state, mv(3, 3, 3, 4))).toBe(false);
  });
  it('two specials always swap, one special and plain glass need a match', () => {
    const state = board({ '3,3': 'a-', '4,3': 'b@' });
    expect(isLegalMove(state, mv(3, 3, 4, 3))).toBe(true);
    expect(isLegalMove(state, mv(3, 3, 2, 3))).toBe(false);
  });
  it('a finished board has none', () => {
    const state = { ...board({ '3,3': 'M.' }), status: 'lost' as const };
    expect(legalMoves(state)).toEqual([]);
    expect(hintMove(state)).toBeNull();
  });
});

describe('the reshuffle', () => {
  it('keeps the same tiles, leaves fixed and special pieces alone, and opens a move', () => {
    for (let seed = 0; seed < 100; seed++) {
      const b = bytesOf(board({ '3,3': '2.', '5,5': 'ak', '6,0': 'A.' })).slice();
      const before = b.slice();
      const r = reshuffle(b, new Stream(seed), 6);
      expect(r.washedIn).toBeUndefined();
      expect([...b].sort()).toEqual([...before].sort());
      for (const c of [cell(3, 3), cell(5, 5), cell(6, 0)]) expect(b[c]).toBe(before[c]);
      expect(hasLine(b)).toBe(false);
      expect(anyLegalMove(b)).toBe(true);
      for (const m of r.moves) expect(b[m.to]).toBe(before[m.from]);
      const moved = new Set(r.moves.map((m) => m.to));
      for (let i = 0; i < 56; i++) if (!moved.has(i)) expect(b[i]).toBe(before[i]);
    }
  });
  it('is announced once by applyMove when a move leaves nothing to do', () => {
    // A quiet board whose only move clears the top of three columns: most refills leave no move behind.
    let seen = 0;
    for (let rng = 0; rng < 60; rng++) {
      const r = applyMove(board({ '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'b.' }, { rng }), mv(3, 0, 2, 0));
      expect(unsettled(r.state)).toEqual([]);
      const shuffles = r.steps.filter((s) => s.t === 'reshuffle');
      expect(shuffles.length).toBe(r.tally.reshuffled ? 1 : 0);
      if (r.tally.reshuffled) { seen++; expect(r.steps.at(-1)).toMatchObject({ t: 'reshuffle', reason: 'no-moves' }); }
    }
    expect(seen).toBeGreaterThan(10);
  });
  it('washes a Moonstone in when no arrangement can work', () => {
    // Barnacles everywhere except two neighbours: no line of three is possible, whatever their colours.
    const only: Record<string, string> = {};
    for (let r = 0; r < 8; r++) for (let c = 0; c < 7; c++) only[`${c},${r}`] = '3.';
    const b = bytesOf(board({ ...only, '2,2': 'a.', '3,2': 'b.' })).slice();
    const r = reshuffle(b, new Stream(3), 6);
    expect(r.moves).toEqual([]);
    expect([cell(2, 2), cell(3, 2)]).toContain(r.washedIn);
    expect(anyLegalMove(b)).toBe(true);
  });
});
