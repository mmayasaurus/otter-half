import { describe, expect, it } from 'vitest';
import { cellAtPoint, DIRS, extendPath, isAdjacent, isLegalPath, linePath, pathLetters, snapLine, tapStep } from './trace';

describe('isAdjacent', () => {
  it('knows corners and edges', () => {
    const near = (cell: number) => Array.from({ length: 16 }, (_, i) => i).filter((i) => isAdjacent(4, cell, i));
    expect(near(0)).toEqual([1, 4, 5]);
    expect(near(15)).toEqual([10, 11, 14]);
    expect(near(4)).toEqual([0, 1, 5, 8, 9]);
    expect(near(5)).toEqual([0, 1, 2, 4, 6, 8, 9, 10]);
  });
  it('does not wrap rows, leave the grid or touch itself', () => {
    expect(isAdjacent(4, 3, 4)).toBe(false);
    expect(isAdjacent(4, 7, 8)).toBe(false);
    expect(isAdjacent(4, 0, 0)).toBe(false);
    expect(isAdjacent(4, 12, 16)).toBe(false);
    expect(isAdjacent(4, 0, -1)).toBe(false);
  });
});

describe('extendPath', () => {
  it('starts, appends and backtracks', () => {
    expect(extendPath(4, [], 5)).toEqual([5]);
    expect(extendPath(4, [5], 10)).toEqual([5, 10]);
    expect(extendPath(4, [5, 10, 11], 10)).toEqual([5, 10]);
  });
  it('ignores the same cell, used cells, far cells and nonsense, keeping the same array', () => {
    const path = [0, 1, 2, 6];
    for (const cell of [6, 1, 0, 12, 99, -1]) expect(extendPath(4, path, cell)).toBe(path);
  });
});

describe('isLegalPath', () => {
  it('checks adjacent paths', () => {
    expect(isLegalPath(4, 'adjacent', [0, 5, 2, 3])).toBe(true);
    expect(isLegalPath(4, 'adjacent', [0])).toBe(true);
    expect(isLegalPath(4, 'adjacent', [])).toBe(false);
    expect(isLegalPath(4, 'adjacent', [0, 1, 0])).toBe(false);
    expect(isLegalPath(4, 'adjacent', [3, 4])).toBe(false);
    expect(isLegalPath(4, 'adjacent', [15, 16])).toBe(false);
  });
  it('checks line paths', () => {
    expect(isLegalPath(8, 'line', [0, 9, 18])).toBe(true);
    expect(isLegalPath(8, 'line', [18, 9, 0])).toBe(true);
    expect(isLegalPath(8, 'line', [0, 1, 9])).toBe(false);
    expect(isLegalPath(8, 'line', [0, 2])).toBe(false);
    expect(isLegalPath(8, 'line', [0, 1, 1])).toBe(false);
  });
});

describe('linePath', () => {
  it('runs in all eight directions', () => {
    const start = 4 * 9 + 4;
    for (const [dx, dy] of DIRS) {
      const step = dy * 9 + dx;
      expect(linePath(9, start, start + 3 * step)).toEqual([start, start + step, start + 2 * step, start + 3 * step]);
    }
  });
  it('is null when misaligned, one cell on itself', () => {
    expect(linePath(8, 0, 10)).toBeNull();
    expect(linePath(8, 0, 64)).toBeNull();
    expect(linePath(8, 7, 8)).toBeNull();
    expect(linePath(8, 5, 5)).toEqual([5]);
  });
});

describe('snapLine', () => {
  const start = 4 * 10 + 4;
  const at = (deg: number, cells: number) => [Math.cos((deg * Math.PI) / 180) * cells, Math.sin((deg * Math.PI) / 180) * cells] as const;

  it('finds each direction', () => {
    DIRS.forEach(([dx, dy], dir) => {
      expect(snapLine(10, start, dx * 3, dy * 3)).toEqual({ path: [0, 1, 2, 3].map((i) => start + i * (dy * 10 + dx)), dir });
    });
  });
  it('has a half-cell dead zone', () => {
    expect(snapLine(10, start, 0.35, 0.35)).toEqual({ path: [start], dir: null });
    expect(snapLine(10, start, 0.55, 0)).toEqual({ path: [start, start + 1], dir: 0 });
  });
  it('stops at the edge', () => {
    expect(snapLine(10, start, 40, 0).path).toEqual([44, 45, 46, 47, 48, 49]);
    expect(snapLine(10, start, -40, -40).path).toEqual([44, 33, 22, 11, 0]);
    expect(snapLine(10, 9, 5, 0)).toEqual({ path: [9], dir: 0 });
  });
  it('straightens a wobbly diagonal', () => {
    expect(snapLine(10, 0, 6.3, 5.6).path).toEqual([0, 11, 22, 33, 44, 55, 66]);
  });
  it('keeps an established direction through a 28 degree wobble but not a 40 degree turn', () => {
    expect(snapLine(10, start, ...at(28, 4), 0).dir).toBe(0);
    expect(snapLine(10, start, ...at(28, 4)).dir).toBe(1);
    expect(snapLine(10, start, ...at(40, 4), 0).dir).toBe(1);
    expect(snapLine(10, start, ...at(-28, 4), 0).dir).toBe(0);
    // Across the wrap from north-east (315) to east (0).
    expect(snapLine(10, start, ...at(-17, 4), 7).dir).toBe(7);
  });
  it('lets a short run turn freely', () => {
    expect(snapLine(10, start, ...at(28, 1.2), 0).dir).toBe(1);
  });
});

describe('cellAtPoint', () => {
  it('floors to a cell and rejects points outside', () => {
    expect(cellAtPoint(4, 80, 0, 0)).toBe(0);
    expect(cellAtPoint(4, 80, 319, 81)).toBe(7);
    expect(cellAtPoint(4, 80, 320, 10)).toBeNull();
    expect(cellAtPoint(4, 80, -1, 10)).toBeNull();
  });
  it('with a radius only answers near a centre', () => {
    expect(cellAtPoint(4, 80, 40, 40 + 28, 0.36 * 80)).toBe(0);
    expect(cellAtPoint(4, 80, 40, 40 + 30, 0.36 * 80)).toBeNull();
    // Halfway between two diagonal neighbours nothing is entered.
    expect(cellAtPoint(4, 80, 80, 80, 0.36 * 80)).toBeNull();
  });
});

describe('tapStep, adjacent', () => {
  const tap = (path: number[], cell: number) => tapStep(4, 'adjacent', 3, path, cell);
  it('starts a path', () => expect(tap([], 5)).toEqual({ path: [5], commit: null, bump: false }));
  it('commits on the last cell when long enough', () => {
    expect(tap([0, 1, 2], 2)).toEqual({ path: [], commit: [0, 1, 2], bump: false });
  });
  it('clears a lone cell, bumps a short pair', () => {
    expect(tap([5], 5)).toEqual({ path: [], commit: null, bump: false });
    expect(tap([5, 6], 6)).toEqual({ path: [5, 6], commit: null, bump: true });
  });
  it('truncates to an earlier cell', () => expect(tap([0, 1, 2, 3], 1).path).toEqual([0, 1]));
  it('appends a free neighbour', () => expect(tap([0, 1], 6).path).toEqual([0, 1, 6]));
  it('moves a lone start but protects a long path', () => {
    expect(tap([0], 15)).toEqual({ path: [15], commit: null, bump: false });
    expect(tap([0, 1, 2], 12)).toEqual({ path: [0, 1, 2], commit: null, bump: true });
  });
  it('ignores cells that do not exist', () => expect(tap([0], 16)).toEqual({ path: [0], commit: null, bump: false }));
});

describe('tapStep, line', () => {
  const tap = (path: number[], cell: number) => tapStep(10, 'line', 2, path, cell);
  it('marks, cancels and commits', () => {
    expect(tap([], 12).path).toEqual([12]);
    expect(tap([12], 12)).toEqual({ path: [], commit: null, bump: false });
    expect(tap([12], 34)).toEqual({ path: [], commit: [12, 23, 34], bump: false });
  });
  it('keeps the start on a crooked or too short end', () => {
    expect(tap([12], 35)).toEqual({ path: [12], commit: null, bump: true });
    expect(tapStep(10, 'line', 4, [12], 14)).toEqual({ path: [12], commit: null, bump: true });
  });
  it('confirms, cancels or replaces a swiped run that waits', () => {
    expect(tap([1, 2, 3], 3).commit).toEqual([1, 2, 3]);
    expect(tap([1, 2, 3], 1).path).toEqual([]);
    expect(tap([1, 2, 3], 50).path).toEqual([50]);
  });
});

it('pathLetters joins cells, qu included', () => {
  expect(pathLetters(['qu', 'i', 't', 'e'], [0, 1, 2, 3])).toBe('quite');
});
