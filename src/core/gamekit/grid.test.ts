import { describe, expect, it } from 'vitest';
import {
  applyGravity, cloneGrid, findMatches, findRuns, floodFill, forEachCell, fromIndex, gridGet, gridLine, gridSet,
  gridWith, inBounds, makeGrid, mapGrid, neighbours, toIndex, type Grid,
} from './grid';
import { rng } from './rng';

/** 'ab.' rows → a grid of characters, '.' = empty (''). */
const parse = (...rows: string[]): Grid<string> => ({
  w: rows[0]!.length,
  h: rows.length,
  cells: rows.join('').split('').map((c) => (c === '.' ? '' : c)),
});
const print = (g: Grid<string>) => Array.from({ length: g.h }, (_, y) => g.cells.slice(y * g.w, (y + 1) * g.w).map((c) => c || '.').join(''));
const xy = (cells: Array<{ x: number; y: number }>) => cells.map((c) => `${c.x},${c.y}`);

describe('grid basics', () => {
  it('fills by value or function, row-major', () => {
    expect(makeGrid(2, 3, 7).cells).toEqual([7, 7, 7, 7, 7, 7]);
    expect(makeGrid(3, 2, (x, y) => `${x}${y}`).cells).toEqual(['00', '10', '20', '01', '11', '21']);
    expect(makeGrid(0, 0, 1).cells).toEqual([]);
  });

  it('bounds, get, set, with, clone, map, index conversions', () => {
    const g = makeGrid(3, 2, 0);
    expect([inBounds(g, 0, 0), inBounds(g, 2, 1), inBounds(g, 3, 0), inBounds(g, 0, 2), inBounds(g, -1, 0), inBounds(g, 0.5, 0)])
      .toEqual([true, true, false, false, false, false]);
    expect(gridSet(g, 1, 1, 5)).toBe(g);
    gridSet(g, 9, 9, 5);
    expect(g.cells).toEqual([0, 0, 0, 0, 5, 0]);
    expect(gridGet(g, 1, 1)).toBe(5);
    expect(gridGet(g, -1, 1)).toBeUndefined();
    const copy = gridWith(g, 0, 0, 9);
    expect(copy.cells[0]).toBe(9);
    expect(g.cells[0]).toBe(0);
    expect(gridWith(g, 9, 9, 1)).toBe(g);
    const c = cloneGrid(g);
    c.cells[0] = 1;
    expect(g.cells[0]).toBe(0);
    expect(mapGrid(g, (v, x, y) => v + x * 10 + y).cells).toEqual([0, 10, 20, 1, 16, 21]);
    const seen: string[] = [];
    forEachCell(g, (_, x, y) => seen.push(`${x},${y}`));
    expect(seen).toEqual(['0,0', '1,0', '2,0', '0,1', '1,1', '2,1']);
    for (let i = 0; i < 6; i++) {
      const p = fromIndex(g, i);
      expect(toIndex(g, p.x, p.y)).toBe(i);
    }
  });

  it('neighbours clockwise from up, clipped at the edges', () => {
    const g = { w: 3, h: 3 };
    expect(xy(neighbours(g, 1, 1))).toEqual(['1,0', '2,1', '1,2', '0,1']);
    expect(neighbours(g, 1, 1, 8)).toHaveLength(8);
    expect(xy(neighbours(g, 0, 0))).toEqual(['1,0', '0,1']);
    expect(neighbours(g, 0, 0, 8)).toHaveLength(3);
  });
});

describe('floodFill', () => {
  const g = parse('aab', 'bab', 'bba');
  it('finds the connected region', () => {
    expect(xy(floodFill(g, 0, 0)).sort()).toEqual(['0,0', '1,0', '1,1']);
    expect(floodFill(g, 2, 2)).toHaveLength(1);
    expect(xy(floodFill(g, 2, 2, undefined, 8)).sort()).toEqual(['0,0', '1,0', '1,1', '2,2']);
    expect(floodFill(g, 5, 5)).toEqual([]);
    expect(floodFill(g, 0, 0, () => true)).toHaveLength(9);
  });

  it('partitions any grid: every cell belongs to exactly one region', () => {
    const r = rng('regions');
    const random = makeGrid(12, 9, () => r.int(0, 2));
    const owner = new Map<string, number>();
    forEachCell(random, (_, x, y) => {
      if (owner.has(`${x},${y}`)) return;
      for (const p of floodFill(random, x, y)) {
        expect(owner.has(`${p.x},${p.y}`)).toBe(false);
        owner.set(`${p.x},${p.y}`, 1);
      }
    });
    expect(owner.size).toBe(108);
  });
});

describe('findRuns / findMatches', () => {
  it('reports a run of five once, in order', () => {
    const runs = findRuns(parse('aaaaa', '.....'));
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ value: 'a', dir: 'h' });
    expect(xy(runs[0]!.cells)).toEqual(['0,0', '1,0', '2,0', '3,0', '4,0']);
  });

  it('scans all four directions and ignores empties and wrap-around', () => {
    const g = parse('a..a', '.aa.', '.aa.', 'a..a');
    const runs = findRuns(g, { min: 4, dirs: 'all' });
    expect(runs.map((r) => r.dir).sort()).toEqual(['a', 'd']);
    expect(xy(runs.find((r) => r.dir === 'a')!.cells)).toEqual(['3,0', '2,1', '1,2', '0,3']);
    expect(findRuns(parse('.aa', 'a..'), { dirs: 'all' })).toEqual([]);
    expect(findRuns(makeGrid(4, 4, ''))).toEqual([]);
  });

  it('accepts custom empty and same', () => {
    const zeros: Grid<number> = { w: 3, h: 1, cells: [0, 0, 0] };
    expect(findRuns(zeros)).toHaveLength(0);
    expect(findRuns(zeros, { empty: () => false })).toHaveLength(1);
    expect(findRuns(parse('aAa'), { same: (a, b) => a.toLowerCase() === b.toLowerCase() })).toHaveLength(1);
  });

  it('merges crossing runs into one group and keeps separate ones apart', () => {
    const groups = findMatches(parse('a..bbb', 'a.....', 'aaa...'));
    expect(groups).toHaveLength(2);
    expect(xy(groups[0]!.cells)).toEqual(['0,0', '0,1', '0,2', '1,2', '2,2']);
    expect(groups[1]!.value).toBe('b');
  });

  it('keeps two different touching colours in different groups', () => {
    const groups = findMatches(parse('aaa', 'bbb'));
    expect(groups.map((g) => g.value)).toEqual(['a', 'b']);
  });

  it('agrees with a brute-force check on random boards', () => {
    const r = rng('brute');
    for (let n = 0; n < 60; n++) {
      const g = makeGrid(7, 6, () => r.pick(['a', 'b', 'c']));
      const expected = new Set<string>();
      forEachCell(g, (v, x, y) => {
        for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
          if (gridGet(g, x + dx, y + dy) === v && gridGet(g, x + 2 * dx, y + 2 * dy) === v) {
            for (let k = 0; k < 3; k++) expected.add(`${x + k * dx},${y + k * dy}`);
          }
        }
      });
      const got = findMatches(g).flatMap((m) => xy(m.cells));
      expect(got.slice().sort()).toEqual([...expected].sort());
    }
  });
});

describe('gridLine / applyGravity', () => {
  it('connects its ends in single steps, in both directions', () => {
    expect(xy(gridLine(0, 0, 3, 0))).toEqual(['0,0', '1,0', '2,0', '3,0']);
    expect(gridLine(2, 2, 2, 2)).toEqual([{ x: 2, y: 2 }]);
    for (const [x, y] of [[5, 2], [-4, 3], [1, -6], [-3, -3]] as const) {
      const line = gridLine(0, 0, x, y);
      expect(line).toHaveLength(Math.max(Math.abs(x), Math.abs(y)) + 1);
      expect(line.at(-1)).toEqual({ x, y });
      for (let i = 1; i < line.length; i++) {
        expect(Math.abs(line[i]!.x - line[i - 1]!.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(line[i]!.y - line[i - 1]!.y)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('drops cells, keeps their order and reports the moves', () => {
    const g = parse('a.c', 'b..', '.d.');
    const moves = applyGravity(g, '');
    expect(print(g)).toEqual(['...', 'a..', 'bdc']);
    expect(moves).toEqual([
      { x: 0, fromY: 0, toY: 1 },
      { x: 0, fromY: 1, toY: 2 },
      { x: 2, fromY: 0, toY: 2 },
    ]);
    expect(applyGravity(g, '')).toEqual([]);
  });
});
