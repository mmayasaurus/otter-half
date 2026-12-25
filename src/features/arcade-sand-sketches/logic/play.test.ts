import { describe, expect, it } from 'vitest';
import { cluesOf, maskOfArt, type CellState } from './clues';
import {
  applyStroke, commitStroke, emptyHistory, lockAxis, redoChanges, remember, stepBack, stepForward, strokeCells,
  strokeTarget, undoChanges, withChanges, type Change,
} from './play';

const NO_LOCKS = new Set<number>();
const grid = (s: string): Uint8Array => Uint8Array.from(s.replace(/\s/g, ''), Number);

describe('strokes', () => {
  it('has a target for both tools and all three start states', () => {
    expect(([0, 1, 2] as CellState[]).map((s) => strokeTarget('trace', s))).toEqual([1, 0, 0]);
    expect(([0, 1, 2] as CellState[]).map((s) => strokeTarget('pebble', s))).toEqual([2, 0, 0]);
  });

  it('locks to the longer axis, and to the row on an exact diagonal', () => {
    expect(lockAxis(5, 12, 12)).toBeNull();
    expect(lockAxis(5, 12, 13)).toBe('row');
    expect(lockAxis(5, 12, 17)).toBe('col');
    expect(lockAxis(5, 12, 18)).toBe('row');
    expect(lockAxis(5, 12, 23)).toBe('col');
  });

  it('covers the range both ways and clamps outside the grid', () => {
    expect(strokeCells(5, 11, null, 3, 2)).toEqual([11]);
    expect(strokeCells(5, 11, 'row', 3, 0)).toEqual([11, 12, 13]);
    expect(strokeCells(5, 11, 'row', -9, 0)).toEqual([11, 10]);
    expect(strokeCells(5, 11, 'col', 4, 99)).toEqual([11, 16, 21]);
  });

  it('changes only grains in the first grain\'s state, never a given', () => {
    const cells = grid('0 1 2 0 0');
    const row = [0, 1, 2, 3, 4];
    expect(applyStroke(cells, new Set([3]), { cells: row, from: 0, to: 1 }).map((c) => c.i)).toEqual([0, 4]);
    expect(applyStroke(cells, NO_LOCKS, { cells: row, from: 2, to: 0 })).toEqual([{ i: 2, before: 2, after: 0 }]);
  });

  it('is judged against the grid at release, not at the start of the drag', () => {
    const stroke = { cells: [0, 1, 2], from: 0 as const, to: 1 as const };
    expect(applyStroke(grid('0 2 0'), NO_LOCKS, stroke).map((c) => c.i)).toEqual([0, 2]);
    expect(applyStroke(grid('1 1 1'), NO_LOCKS, stroke)).toEqual([]);
  });
});

describe('auto-pebble', () => {
  const clues = cluesOf(maskOfArt(['aa.', 'a..', '...']), 3);
  const stroke = { cells: [0, 1], from: 0 as const, to: 1 as const };

  it('fills the rest of every line the stroke finished', () => {
    const changes = commitStroke(new Uint8Array(9), clues, NO_LOCKS, stroke, { autoPebble: true });
    expect(changes.map((c) => [c.i, c.after])).toEqual([[0, 1], [1, 1], [2, 2], [4, 2], [7, 2]]);
  });

  it('stays out of the way when off, and off the hidden axis', () => {
    expect(commitStroke(new Uint8Array(9), clues, NO_LOCKS, stroke, { autoPebble: false })).toHaveLength(2);
    const rowsOnly = commitStroke(new Uint8Array(9), clues, NO_LOCKS, stroke, { autoPebble: true, axes: ['row'] });
    expect(rowsOnly.map((c) => c.i)).toEqual([0, 1, 2]);
  });

  it('lets a pebble on a finished line be lifted', () => {
    const done = grid('112 100 000');
    expect(commitStroke(done, clues, NO_LOCKS, { cells: [2], from: 2, to: 0 }, { autoPebble: true })).toHaveLength(1);
  });

  it('undoes together with its stroke', () => {
    const start = new Uint8Array(9);
    const changes = commitStroke(start, clues, NO_LOCKS, stroke, { autoPebble: true });
    const after = withChanges(start, changes);
    expect(withChanges(after, undoChanges(after, changes))).toEqual(start);
  });
});

describe('undo and redo', () => {
  const changes: Change[] = [{ i: 0, before: 0, after: 1 }, { i: 1, before: 0, after: 1 }];

  it('skips grains someone else has changed since', () => {
    expect(undoChanges(grid('1 2'), changes)).toEqual([{ i: 0, before: 1, after: 0 }]);
    expect(redoChanges(grid('0 2'), changes)).toEqual([changes[0]]);
  });

  it('walks back and forth, forgets redo on a new stroke, and keeps 100', () => {
    let h = remember(emptyHistory<Change>(), changes);
    expect(remember(h, [])).toBe(h);
    const back = stepBack(h)!;
    expect(back.changes).toBe(changes);
    expect(stepBack(back.history)).toBeNull();
    expect(stepForward(back.history)!.history).toEqual(h);
    expect(stepForward(remember(back.history, changes))).toBeNull();
    for (let i = 0; i < 150; i++) h = remember(h, changes);
    expect(h.done).toHaveLength(100);
  });
});
