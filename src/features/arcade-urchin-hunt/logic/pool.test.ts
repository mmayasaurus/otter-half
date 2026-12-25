import { describe, expect, it } from 'vitest';
import { chordCells, dip, ouchCount, percentOpen, poolStatus, safeCellsLeft, setKelp, unmarked } from './pool';
import { poolOf } from './fixtures';
import { cellsOf } from './grid';
import { OUCH_LIMIT } from './spec';

// 0 1 2 3 4
// 5 6 7 8 9      urchins at 3 and 13
const ROWS = ['...*.', '.....', '...*.'];

describe('dip', () => {
  it('opens one numbered cell', () => {
    const s = poolOf(ROWS);
    const r = dip(s, [7], 1);
    expect(r.opened).toEqual([7]);
    expect(s.counts[7]).toBe(2);
    expect(r.state.openedBy[7]).toBe(1);
    expect(cellsOf(s.open)).toEqual([]); // the input state is untouched
  });
  it('floods from a zero to its numbered rim, never onto an urchin', () => {
    const r = dip(poolOf(ROWS), [0], 2);
    expect(r.opened.slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 5, 6, 7, 10, 11, 12]);
    expect(r.opened[0]).toBe(0);
    expect(r.ouched).toEqual([]);
    expect(r.state.openedBy[12]).toBe(2);
  });
  it('a flood passes through kelp and lifts it', () => {
    const s = setKelp(setKelp(poolOf(ROWS), 6, true, 1), 3, true, 2);
    const r = dip(s, [0], 1);
    expect(r.state.open[6]).toBe(1);
    expect(r.state.open[11]).toBe(1); // reached beyond the kelp
    expect(r.state.kelp[6]).toBe(0);
    expect(r.state.kelp[3]).toBe(2); // the kelp on the urchin stays
  });
  it('does nothing on kelp, on open and on ouched cells', () => {
    const marked = setKelp(poolOf(ROWS), 3, true, 1);
    expect(dip(marked, [3], 1)).toEqual({ state: marked, opened: [], ouched: [] });
    const woken = dip(poolOf(ROWS), [3], 1);
    expect(woken.ouched).toEqual([3]);
    expect(ouchCount(woken.state)).toBe(1);
    expect(dip(woken.state, [3], 1).state).toBe(woken.state);
    const open = dip(woken.state, [7], 1).state;
    expect(dip(open, [7, -1, 99], 2).state).toBe(open);
  });
});

describe('kelp', () => {
  it('goes on covered cells only, keeps its planter, and comes off again', () => {
    const s = dip(poolOf(ROWS), [7], 1).state;
    expect(setKelp(s, 7, true, 1)).toBe(s);
    const k = setKelp(s, 3, true, 2);
    expect(k.kelp[3]).toBe(2);
    expect(setKelp(k, 3, true, 1)).toBe(k);
    expect(setKelp(k, 3, false, 1).kelp[3]).toBe(0);
    const woken = dip(s, [13], 1).state;
    expect(setKelp(woken, 13, true, 1)).toBe(woken);
  });
  it('counts towards the urchins left, never below zero', () => {
    let s = poolOf(ROWS);
    expect(unmarked(s)).toBe(2);
    s = dip(s, [3], 1).state;
    expect(unmarked(s)).toBe(1);
    for (const c of [4, 9, 14]) s = setKelp(s, c, true, 1);
    expect(unmarked(s)).toBe(0);
  });
});

describe('chord', () => {
  const start = () => dip(poolOf(ROWS), [0], 1).state; // opens columns 0 to 2
  it('waits until kelp plus ouches equal the number', () => {
    const s = start();
    expect(s.counts[7]).toBe(2);
    expect(chordCells(s, 7)).toEqual([]);
    const one = setKelp(s, 3, true, 1);
    expect(chordCells(one, 7)).toEqual([]);
    const both = setKelp(one, 13, true, 2);
    expect(chordCells(both, 7)).toEqual([8]);
    expect(dip(both, chordCells(both, 7), 1).opened).toEqual([8]);
  });
  it('counts an ouched neighbour like kelp', () => {
    const s = dip(start(), [3], 1).state;
    expect(chordCells(setKelp(s, 13, true, 1), 7)).toEqual([8]);
  });
  it('too much kelp also blocks it, and so do blanks and covered cells', () => {
    let s = start();
    for (const c of [3, 8, 13]) s = setKelp(s, c, true, 1);
    expect(chordCells(s, 7)).toEqual([]);
    expect(chordCells(s, 0)).toEqual([]);
    expect(chordCells(s, 4)).toEqual([]);
  });
  it('a wrong marker wakes one urchin per wrong cell', () => {
    // The 2 has kelp on 8 and 13: the real one at 3 is dipped.
    let s = start();
    for (const c of [8, 13]) s = setKelp(s, c, true, 1);
    const cells = chordCells(s, 7);
    expect(cells).toEqual([3]);
    const r = dip(s, cells, 1);
    expect(r.ouched).toEqual([3]);
    const twin = poolOf(['...', '...', '*.*']);
    let t = dip(twin, [4], 1).state;
    for (const c of [0, 1]) t = setKelp(t, c, true, 1);
    expect(dip(t, chordCells(t, 4), 1).ouched).toEqual([6, 8]);
  });
  it('has nothing to do when every neighbour is settled', () => {
    let s = start();
    for (const c of [3, 13]) s = setKelp(s, c, true, 1);
    s = dip(s, [8], 1).state;
    expect(chordCells(s, 7)).toEqual([]);
  });
});

describe('status', () => {
  it('moves from open to cleared', () => {
    let s = poolOf(ROWS);
    expect(poolStatus(s, OUCH_LIMIT)).toBe('open');
    expect(percentOpen(s)).toBe(0);
    s = dip(s, [0, 8, 4, 9], 1).state;
    expect(percentOpen(s)).toBeLessThan(100);
    s = dip(s, [14], 1).state;
    expect(safeCellsLeft(s)).toBe(0);
    expect(poolStatus(s, OUCH_LIMIT)).toBe('cleared');
    expect(percentOpen(s)).toBe(100);
  });
  it('washed wins over cleared, and the limit follows the comfort level', () => {
    let s = dip(poolOf(ROWS), [0, 8, 4, 9, 14], 1).state;
    s = dip(s, [3], 1).state;
    expect(poolStatus(s, 3)).toBe('cleared');
    expect(poolStatus(s, 1)).toBe('washed');
    s = dip(s, [13], 1).state;
    expect(poolStatus(s, 2)).toBe('washed');
  });
});
