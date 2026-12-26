import { describe, expect, it } from 'vitest';
import { rack } from './fixtures';
import { at, cellAt, cellCenter, cellPxAt, cellTowards, pitBoard, rowCol, sameGeometry, squareGrid } from './geometry';
import { graphBoard } from './riders/graph';
import { hexRhombus } from './riders/hex';
import { markSpot, pointsBoard, stackSpot } from './riders/points';
import type { Geometry } from './types';

const chess = squareGrid(8, 8, { checkered: true, coords: true });
const square = graphBoard([{ x: 50, y: 50 }, { x: 250, y: 50 }, { x: 250, y: 250 }, { x: 50, y: 250 }], [[0, 1], [1, 2], [2, 3], [3, 0]]);
const ALL: Record<string, Geometry> = {
  chess, everyWay: squareGrid(6, 9, { neighbours: 'all' }), points: squareGrid(13, 13, { on: 'points' }), pits3: pitBoard(3), pits6: pitBoard(6), pits8: pitBoard(8),
  rack: rack(7, 6), graph: square, backgammon: pointsBoard(), hex3: hexRhombus(3), hex9: hexRhombus(9), hex13: hexRhombus(13),
};

describe('squareGrid', () => {
  it('has the golden values of the spec', () => {
    expect(chess.cells).toHaveLength(64);
    expect(chess.width).toBe(800);
    expect(cellCenter(chess, 56)).toEqual([50, 750]);
    expect(cellCenter(chess, 56, true)).toEqual([750, 50]);
    expect(chess.neighbours(0)).toEqual([1, 8]);
    expect(chess.neighbours(9)).toEqual([1, 10, 17, 8]);
    expect(rowCol(chess, 37)).toEqual([4, 5]);
    expect(chess.cells[28]?.label).toBe('e5');
    expect(chess.cells[at(chess, 0, 0)]?.label).toBe('a8');
    expect(chess.cells[at(chess, 7, 0)]?.label).toBe('a1');
  });

  it('makes the bottom right square of an even board light', () => {
    expect(chess.cells[63]?.alt).toBeUndefined();
    expect(chess.cells[56]?.alt).toBe(true);
  });

  it('lists diagonal neighbours after the straight ones', () => {
    expect(squareGrid(8, 8, { neighbours: 'all' }).neighbours(9)).toEqual([1, 10, 17, 8, 2, 18, 16, 0]);
    expect(chess.neighbours(-1)).toEqual([]);
    expect(chess.neighbours(64)).toEqual([]);
  });

  it('draws lines between cells, or through points', () => {
    expect(chess.lines).toEqual([]);
    expect(squareGrid(3, 4).lines).toHaveLength(2 + 3);
    const lake = squareGrid(9, 9, { on: 'points', stars: [40] });
    expect(lake.kind).toBe('points');
    expect(lake.lines?.[0]).toEqual([50, 50, 850, 50]);
    expect(lake.stars).toEqual([40]);
    expect(lake.cells[0]).toMatchObject({ r: 46, shape: 'circle' });
  });

  it('refuses sizes it cannot draw', () => {
    for (const [r, c] of [[1, 8], [8, 20], [2.5, 3], [NaN, 3]] as const) expect(() => squareGrid(r, c)).toThrow('squareGrid: rows and cols must be whole numbers from 2 to 19');
  });
});

describe('pitBoard', () => {
  const g = pitBoard(6);
  it('has the golden values of the spec', () => {
    expect(g.cells).toHaveLength(14);
    expect([g.width, g.height]).toEqual([744, 480]);
    const centres: [number, [number, number]][] = [[0, [122, 340]], [5, [622, 340]], [6, [708, 240]], [7, [622, 140]], [12, [122, 140]], [13, [36, 240]]];
    for (const [id, xy] of centres) expect(cellCenter(g, id)).toEqual(xy);
    expect(cellCenter(g, 7, true)).toEqual([122, 340]);
    expect(g.neighbours(13)).toEqual([0, 12]);
    expect(g.cells[7]).toMatchObject({ label: 'house 1', tag: { x: 622, y: 25 } });
    expect(g.cells[6]).toMatchObject({ label: 'store', shape: 'store', tag: { x: 708, y: 455 } });
  });
  it('gives each house a generous target', () => expect(cellPxAt(g)).toBeCloseTo((72 * 328) / 744));
  it('refuses other sizes', () => {
    expect(() => pitBoard(2)).toThrow(RangeError);
    expect(() => pitBoard(9)).toThrow(RangeError);
  });
});

describe('every geometry', () => {
  it.each(Object.entries(ALL))('%s: a tap on a centre finds its cell, flipped or not', (_, g) => {
    for (const flip of [false, true]) for (const c of g.cells) expect(cellAt(g, ...cellCenter(g, c.id, flip), flip)).toBe(c.id);
  });
  it.each(Object.entries(ALL))('%s: neighbours are mutual and never oneself', (_, g) => {
    for (const c of g.cells) for (const n of g.neighbours(c.id)) {
      expect(n).not.toBe(c.id);
      expect(g.neighbours(n)).toContain(c.id);
    }
  });
  it.each(Object.entries(ALL))('%s: every cell can be reached with the arrow keys', (_, g) => {
    for (const flip of [false, true]) {
      const seen = new Set([g.cells[0]?.id as number]);
      const todo = [...seen];
      for (let id = todo.pop(); id !== undefined; id = todo.pop()) {
        for (const dir of ['up', 'down', 'left', 'right'] as const) {
          const next = cellTowards(g, id, dir, flip);
          if (next !== null && !seen.has(next)) { seen.add(next); todo.push(next); }
        }
      }
      expect(seen.size).toBe(g.cells.length);
    }
  });
  it.each(Object.entries(ALL))('%s: is the same board when built again', (_, g) => {
    expect(sameGeometry(g, { ...g, cells: g.cells.map((c) => ({ ...c })) })).toBe(true);
    expect(sameGeometry(g, squareGrid(5, 5))).toBe(false);
  });
});

describe('cellAt', () => {
  it('gives a border between two cells to the lower id', () => {
    expect(cellAt(chess, 100, 50)).toBe(0);
    expect(cellAt(chess, 100, 100)).toBe(0);
  });
  it('is null off the board and between hand-placed cells', () => {
    expect(cellAt(chess, -1, 50)).toBeNull();
    expect(cellAt(chess, 801, 50)).toBeNull();
    expect(cellAt(square, 150, 150)).toBeNull();
    expect(cellAt(hexRhombus(5), 5, 5)).toBeNull();
  });
});

describe('moving with the arrow keys', () => {
  it('follows the drawing when the board is turned', () => {
    expect(cellTowards(chess, 28, 'up')).toBe(20);
    expect(cellTowards(chess, 28, 'up', true)).toBe(36);
    expect(cellTowards(chess, 28, 'left', true)).toBe(29);
    expect(cellTowards(chess, 0, 'up')).toBeNull();
    expect(cellTowards(chess, 0, 'down', true)).toBeNull();
  });
  it('goes across the pits', () => {
    const g = pitBoard(6);
    expect(cellTowards(g, 0, 'up')).toBe(12);
    expect(cellTowards(g, 0, 'right')).toBe(1);
    expect(cellTowards(g, 5, 'right')).toBe(6);
    expect(cellTowards(g, 0, 'left')).toBe(13);
    expect(cellTowards(g, 6, 'left')).toBe(5);
    expect(cellTowards(g, 0, 'up', true)).not.toBe(12);
  });
});

it('names the mistake when a cell or a row does not exist', () => {
  expect(() => cellCenter(chess, 99)).toThrow('cellCenter: there is no cell 99');
  expect(() => at(chess, 8, 0)).toThrow(RangeError);
  expect(() => rowCol(chess, 64)).toThrow(RangeError);
  expect(() => at(pitBoard(6), 0, 0)).toThrow('no rows and columns');
});

describe('graphBoard', () => {
  it('sizes itself, labels its points and refuses bad links', () => {
    expect([square.width, square.height]).toEqual([300, 300]);
    expect(square.cells[2]).toMatchObject({ label: 'point 3', r: 40, w: 120 });
    expect(square.neighbours(0)).toEqual([1, 3]);
    expect(() => graphBoard([{ x: 0, y: 0 }], [[0, 1]])).toThrow(RangeError);
    expect(() => graphBoard([{ x: 0, y: 0 }], [[0, 0]])).toThrow(RangeError);
  });
});

describe('pointsBoard', () => {
  const g = pointsBoard();
  it('puts each seat home at the bottom right', () => {
    expect(g.cells).toHaveLength(28);
    expect(cellCenter(g, 0)).toEqual([1250, 950]);
    expect(cellCenter(g, 11)).toEqual([50, 950]);
    expect(cellCenter(g, 12)).toEqual([50, 330]);
    expect(cellCenter(g, 23)).toEqual([1250, 330]);
    expect(cellCenter(g, 23, true)).toEqual([1250, 950]);
    expect(cellCenter(g, 24)).toEqual([650, 800]);
    expect(cellCenter(g, 27, true)).toEqual([650, 1240]);
  });
  it('stacks from the base and squeezes tall stacks', () => {
    const point = g.cells[0] as (typeof g.cells)[number];
    expect(stackSpot(point, 0, 1, true).dy).toBe(200);
    expect(stackSpot(point, 0, 1, false).dy).toBe(-200);
    expect(stackSpot(point, 4, 5, true)).toMatchObject({ dy: 200 - 4 * 92, numeral: null });
    expect(stackSpot(point, 7, 8, true)).toMatchObject({ dy: 200 - 368, numeral: '8' });
    expect(stackSpot(point, 6, 8, true).numeral).toBeNull();
  });
  it('marks the outermost checker, or the next free place', () => {
    const point = g.cells[0] as (typeof g.cells)[number];
    expect(markSpot('selected', point, 3, true)).toEqual([0, 200 - 2 * 92]);
    expect(markSpot('legal', point, 3, true)).toEqual([0, 200 - 3 * 92]);
    expect(markSpot('last-to', point, 0, false)).toEqual([0, -200]);
  });
  it('keeps the last-move diamond clear of a tall stack and inside its triangle', () => {
    const point = g.cells[0] as (typeof g.cells)[number];
    for (const [atBottom, out] of [[true, -1], [false, 1]] as const) {
      const [, top] = markSpot('selected', point, 9, atBottom);
      const [, mark] = markSpot('last-to', point, 9, atBottom);
      expect((mark - top) * out).toBeGreaterThan(point.r + 17); // 15 units of diamond and 2 of its edge
      expect(Math.abs(mark) + 17).toBeLessThan((point.h as number) / 2);
    }
  });
});

describe('hexRhombus', () => {
  it('has the size and neighbours of the spec', () => {
    const g = hexRhombus(9);
    expect(g.width).toBe(900);
    expect(g.height).toBeCloseTo(1501.1, 1);
    expect(g.neighbours(40)).toEqual([31, 32, 41, 49, 48, 39]);
    expect(g.borders?.map((b) => b.side)).toEqual([0, 0, 1, 1]);
    for (const b of g.borders ?? []) for (const [x, y] of b.points) {
      expect(x).toBeGreaterThanOrEqual(-0.01);
      expect(x).toBeLessThanOrEqual(900.01);
      expect(y).toBeGreaterThanOrEqual(-0.01);
      expect(y).toBeLessThanOrEqual(g.height + 0.01);
    }
  });
  it('keeps all six neighbours one step away', () => {
    const g = hexRhombus(9);
    const [x, y] = cellCenter(g, 40);
    for (const n of g.neighbours(40)) {
      const [nx, ny] = cellCenter(g, n);
      expect(Math.hypot(nx - x, ny - y)).toBeCloseTo(100, 1);
    }
  });
});
