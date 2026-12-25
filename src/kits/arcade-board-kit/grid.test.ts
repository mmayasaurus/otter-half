import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import {
  cellCoord, cellIndex, colCells, collapseRows, compactDown, floodFill, fullCols, fullRows, hexNeighbors, inBounds,
  neighborTable, neighbors4, neighbors8, rowCells,
} from './grid';

const G33 = { cols: 3, rows: 3 };
const G43 = { cols: 4, rows: 3 };

describe('indices', () => {
  it('converts both ways and returns -1 outside', () => {
    for (let i = 0; i < 12; i++) {
      const { col, row } = cellCoord(G43, i);
      expect(cellIndex(G43, col, row)).toBe(i);
      expect(inBounds(G43, col, row)).toBe(true);
    }
    for (const [c, r] of [[-1, 0], [0, -1], [4, 0], [0, 3], [0.5, 0]] as const) expect(cellIndex(G43, c, r)).toBe(-1);
  });

  it('lists rows and columns', () => {
    expect(rowCells(G43, 1)).toEqual([4, 5, 6, 7]);
    expect(colCells(G43, 2)).toEqual([2, 6, 10]);
    expect(rowCells(G43, 3)).toEqual([]);
    expect(colCells(G43, -1)).toEqual([]);
  });
});

describe('neighbours', () => {
  it('returns the pinned vectors in the contract order', () => {
    expect(neighbors4(G33, 4)).toEqual([1, 5, 7, 3]);
    expect(neighbors4(G33, 0)).toEqual([1, 3]);
    expect(neighbors8(G33, 4)).toEqual([1, 2, 5, 8, 7, 6, 3, 0]);
    expect(neighbors8(G33, 0)).toEqual([1, 4, 3]);
    expect(hexNeighbors(G43, 5)).toEqual([6, 10, 9, 4, 1, 2]);
    expect(hexNeighbors(G43, 1)).toEqual([2, 5, 4, 0]);
    expect(hexNeighbors(G43, 7)).toEqual([11, 6, 3]);
    expect(hexNeighbors(G43, 8)).toEqual([9, 4]);
  });

  it('has frozen, memoised tables that agree with the functions', () => {
    const g = { cols: 9, rows: 10 };
    for (const [kind, fn] of [[4, neighbors4], [8, neighbors8], ['hex', hexNeighbors]] as const) {
      const table = neighborTable(g, kind);
      expect(table).toHaveLength(90);
      table.forEach((list, i) => expect(list).toEqual(fn(g, i)));
      expect(neighborTable({ ...g }, kind)).toBe(table);
      expect(Object.isFrozen(table) && Object.isFrozen(table[0])).toBe(true);
    }
  });

  it('makes hex adjacency symmetric and equal to "one cell apart" with odd rows shifted right', () => {
    const g = { cols: 9, rows: 10 };
    const pos = (i: number) => ({ x: (i % 9) + (Math.floor(i / 9) % 2) * 0.5, y: Math.floor(i / 9) * Math.sqrt(0.75) });
    for (let i = 0; i < 90; i++) {
      const near: number[] = [];
      for (let j = 0; j < 90; j++) {
        const a = pos(i);
        const b = pos(j);
        if (j !== i && Math.hypot(a.x - b.x, a.y - b.y) < 1.01) near.push(j);
      }
      expect([...hexNeighbors(g, i)].sort((a, b) => a - b)).toEqual(near);
    }
  });
});

describe('floodFill', () => {
  it('visits starts first, then by distance', () => {
    expect(floodFill(G33, 4, () => true)).toEqual([4, 1, 5, 7, 3, 2, 0, 8, 6]);
    expect(floodFill(G33, [0, 8, 0], () => true).slice(0, 2)).toEqual([0, 8]);
    expect(floodFill(G33, [0, 8, 0], () => true)).toHaveLength(9);
  });

  it('respects pass, custom neighbours and blocked starts', () => {
    const wall = new Set([1, 4, 7]);
    const open = (i: number) => !wall.has(i);
    expect(floodFill(G33, 0, open)).toEqual([0, 3, 6]);
    expect(floodFill(G33, [1, 2], open)).toEqual([2, 5, 8]);
    expect(floodFill(G33, 4, open)).toEqual([]);
    expect(floodFill(G33, [], open)).toEqual([]);
    expect(floodFill(G33, [-1, 99], open)).toEqual([]);
    expect(floodFill(G33, 0, (i) => i % 4 === 0, neighbors8)).toEqual([0, 4, 8]);
    expect(floodFill(G43, 1, (i) => [1, 5, 10].includes(i), hexNeighbors)).toEqual([1, 5, 10]);
    expect(floodFill(G33, 0, () => true, (_, i) => (i + 4 < 9 ? [i + 4] : []))).toEqual([0, 4, 8]);
  });

  it('asks about each cell at most once and copes with a 64 x 64 field', () => {
    const asked = new Map<number, number>();
    const region = floodFill({ cols: 64, rows: 64 }, 0, (i) => {
      asked.set(i, (asked.get(i) ?? 0) + 1);
      return true;
    }, neighbors8);
    expect(region).toHaveLength(4096);
    expect(new Set(region).size).toBe(4096);
    expect(Math.max(...asked.values())).toBe(1);
  });
});

describe('full lines', () => {
  it('finds full rows and columns in ascending order', () => {
    const on = new Set([0, 1, 2, 3, 8, 9, 10, 11, 5]);
    expect(fullRows(G43, (i) => on.has(i))).toEqual([0, 2]);
    expect(fullCols(G43, (i) => on.has(i))).toEqual([1]);
    expect(fullRows(G43, () => false)).toEqual([]);
  });
});

describe('compactDown', () => {
  it('reproduces the worked example', () => {
    const cells = ['a', 0, 0, 'b', 'c', 0];
    const before = [...cells];
    expect(compactDown(cells, { cols: 2, rows: 3 }, (c) => c === 0)).toEqual({
      cells: [0, 0, 'a', 0, 'c', 'b'],
      falls: [{ from: 0, to: 2 }, { from: 3, to: 5 }],
    });
    expect(cells).toEqual(before);
  });

  it('settles each segment between fixed cells on its own', () => {
    const { cells, falls } = compactDown(['a', '.', '#', 'b', '.', '.'], { cols: 1, rows: 6 }, (c) => c === '.', { fixed: (c) => c === '#' });
    expect(cells).toEqual(['.', 'a', '#', '.', '.', 'b']);
    expect(falls).toEqual([{ from: 3, to: 5 }, { from: 0, to: 1 }]); // lowest faller first
  });

  it('keeps every column\u2019s cells and their order, and reports exactly the moves', () => {
    const r = rng('compact');
    const g = { cols: 7, rows: 8 };
    for (let round = 0; round < 60; round++) {
      // Cells are unique objects, so identity is checked and empties must be moved, not recreated.
      const cells = Array.from({ length: 56 }, (_, i) => ({ i, empty: r.chance(0.4), fixed: r.chance(0.1) }));
      const isEmpty = (c: { empty: boolean; fixed: boolean }) => c.empty && !c.fixed;
      const { cells: out, falls } = compactDown(cells, g, isEmpty, { fixed: (c) => c.fixed });
      for (let c = 0; c < g.cols; c++) {
        const ids = (list: typeof cells, keep: (x: (typeof cells)[number]) => boolean) => colCells(g, c).map((i) => list[i]!).filter(keep).map((x) => x.i);
        expect(ids(out, () => true).sort((a, b) => a - b)).toEqual(ids(cells, () => true));
        expect(ids(out, (x) => !isEmpty(x))).toEqual(ids(cells, (x) => !isEmpty(x)));
      }
      out.forEach((cell, i) => {
        if (cell.fixed) expect(cell.i).toBe(i);
        const above = i - g.cols;
        if (isEmpty(cell) && above >= 0) expect(isEmpty(out[above]!) || out[above]!.fixed).toBe(true);
      });
      const moved = out.flatMap((cell, to) => (!isEmpty(cell) && cell.i !== to ? [`${cell.i}>${to}`] : [])).sort();
      expect(falls.map((f) => `${f.from}>${f.to}`).sort()).toEqual(moved);
      const order = falls.map((f) => (f.from % g.cols) * 100 - Math.floor(f.from / g.cols));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });
});

describe('collapseRows', () => {
  const g = { cols: 2, rows: 5 };
  const cells = [1, 0, 2, 2, 3, 0, 4, 4, 5, 0];

  it('returns a copy when nothing is removed', () => {
    const out = collapseRows(cells, g, [], 0);
    expect(out).toEqual({ cells, falls: [] });
    expect(out.cells).not.toBe(cells);
  });

  it('removes one row', () => {
    expect(collapseRows(cells, g, [3], 0)).toEqual({
      cells: [0, 0, 1, 0, 2, 2, 3, 0, 5, 0],
      falls: [{ from: 4, to: 6 }, { from: 3, to: 5 }, { from: 2, to: 4 }, { from: 0, to: 2 }],
    });
  });

  it('removes adjacent, non-adjacent, repeated and unsorted rows', () => {
    expect(collapseRows(cells, g, [2, 1], 0).cells).toEqual([0, 0, 0, 0, 1, 0, 4, 4, 5, 0]);
    expect(collapseRows(cells, g, [3, 1, 3], 0).cells).toEqual([0, 0, 0, 0, 1, 0, 3, 0, 5, 0]);
    expect(collapseRows(cells, g, [0, 1, 2, 3, 4], 0)).toEqual({ cells: Array(10).fill(0), falls: [] });
  });
});
