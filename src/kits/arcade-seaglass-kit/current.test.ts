import { describe, expect, it } from 'vitest';
import { bytesOf } from './board';
import { shiftRow } from './current';
import { applyMove } from './engine';
import { board, cell, mv, unsettled } from './testkit';

const rowGlass = (b: Uint8Array, r: number): number[] => [0, 1, 2, 3, 4, 5, 6].map((c) => (b[cell(c, r)] & 7) - 1);

describe('shiftRow', () => {
  it.each([1, -1] as const)('moves every tile one step and wraps (dir %i)', (dir) => {
    const b = bytesOf(board({})).slice();
    const before = rowGlass(b, 4);
    const moves = shiftRow(b, { row: 4, dir });
    expect(moves).toHaveLength(7);
    expect(rowGlass(b, 4)).toEqual(before.map((_, c) => before[(c - dir + 7) % 7]));
  });
  it('skips holes, barnacles and tangled tiles; sand stays; anchors, specials and Moonstones ride along', () => {
    const start = board({ '0,4': '#.', '2,4': '2.', '4,4': 'ck', '1,4': 'A.', '3,4': 'M.', '5,4': 'a@', '6,4': 'b.' },
      { floor: ['.......', '.......', '.......', '.......', '.s...S.', '.......', '.......', '.......'] });
    const b = bytesOf(start).slice();
    expect(shiftRow(b, { row: 4, dir: 1 })).toEqual([
      { from: cell(1, 4), to: cell(3, 4) }, { from: cell(3, 4), to: cell(5, 4) },
      { from: cell(5, 4), to: cell(6, 4) }, { from: cell(6, 4), to: cell(1, 4) },
    ]);
    const tile = (c: number): number => b[cell(c, 4)] & 0x3f;
    const was = (c: number): number => bytesOf(start)[cell(c, 4)] & 0x3f;
    expect([1, 3, 5, 6].map(tile)).toEqual([was(6), was(1), was(3), was(5)]);
    expect([0, 2, 4].map(tile)).toEqual([0, 2, 4].map(was));
    expect([1, 5].map((c) => b[cell(c, 4)] >> 6)).toEqual([1, 2]);
  });
  it('does nothing with fewer than two movable cells', () => {
    const b = bytesOf(board({ '0,4': '1.', '1,4': '1.', '2,4': '1.', '3,4': '1.', '4,4': '1.', '5,4': '1.' })).slice();
    expect(shiftRow(b, { row: 4, dir: 1 })).toEqual([]);
  });
});

describe('the current in play', () => {
  // Two separate matches far from row 6, so the drift is the only thing that touches it.
  const lines = { '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'b.' };
  const current = { row: 6, dir: 1 as const, every: 2 };

  it('counts valid moves only, shifts on the last, and starts over', () => {
    const s0 = board(lines, { level: { current } });
    expect(s0.currentIn).toBe(2);
    const bad = applyMove(s0, mv(0, 0, 1, 0));
    expect(bad.state.currentIn).toBe(2);
    const s1 = applyMove(s0, mv(3, 0, 2, 0));
    expect(s1.state.currentIn).toBe(1);
    expect(s1.tally.currentShifted).toBe(false);
    const due = applyMove({ ...s0, currentIn: 1 }, mv(3, 0, 2, 0));
    expect(due.tally.currentShifted).toBe(true);
    expect(due.steps.find((s) => s.t === 'current')).toMatchObject({ row: 6, dir: 1 });
    expect(due.state.currentIn).toBe(2);
  });
  it('resolves the match it makes as a free cascade from chain one', () => {
    // Row 6 drifts right: the d at (1,6) arrives at (2,6), under d's at (2,4) and (2,5).
    const start = { ...board({ ...lines, '1,6': 'd.', '2,4': 'd.', '2,5': 'd.', '2,6': 'b.', '2,7': 'e.', '2,3': 'b.' }, { level: { current } }), currentIn: 1 };
    const { steps, state } = applyMove(start, mv(3, 0, 2, 0));
    const at = steps.findIndex((s) => s.t === 'current');
    expect(steps[at + 1]).toMatchObject({ t: 'clear', chain: 1 });
    const clear = steps[at + 1];
    if (clear.t === 'clear') expect(clear.cells).toEqual(expect.arrayContaining([cell(2, 4), cell(2, 5), cell(2, 6)]));
    expect(state.movesMade).toBe(1);
    expect(state.movesLeft).toBe(start.movesLeft - 1);
    expect(unsettled(state)).toEqual([]);
  });
  it('sinks an anchor it carries onto a shallower seabed', () => {
    const start = { ...board({ ...lines, '3,6': 'A.', '4,7': '#.' }, { level: { current } }), currentIn: 1 };
    const { steps, tally } = applyMove(start, mv(3, 0, 2, 0));
    const at = steps.findIndex((s) => s.t === 'current');
    expect(steps[at + 1]).toEqual({ t: 'sink', cells: [cell(4, 6)], points: 150 });
    expect(tally.anchors).toBe(1);
  });
});
