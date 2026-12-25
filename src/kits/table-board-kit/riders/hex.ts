// R5: a rhombus of pointy-top hexagons with its long diagonal upright (spec 4.4).
import type { Cell, Geometry } from '../types';

const SIDE = 100 / Math.sqrt(3);
const STEP = 50 * Math.sqrt(3);
const round = (n: number): number => Math.round(n * 1000) / 1000;
const AROUND = [[-1, 0], [-1, 1], [0, 1], [1, 0], [1, -1], [0, -1]] as const;

export function hexRhombus(n: number): Geometry {
  if (!Number.isInteger(n) || n < 3 || n > 13) throw new RangeError('hexRhombus: n must be a whole number from 3 to 13');
  const centre = (row: number, col: number): [number, number] => [50 * n + 50 * (col - row), round(SIDE + STEP * (row + col))];
  const cells: Cell[] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const [x, y] = centre(row, col);
      cells.push({ id: row * n + col, x, y, r: 40, w: 100, h: round(2 * SIDE), shape: 'hex', label: `${String.fromCharCode(97 + col)}${row + 1}` });
    }
  }
  /** Corner `k` of a hexagon, clockwise from the top. */
  const corner = (row: number, col: number, k: number): [number, number] => {
    const [x, y] = centre(row, col);
    const a = ((k * 60 - 90) * Math.PI) / 180;
    return [round(x + SIDE * Math.cos(a)), round(y + SIDE * Math.sin(a))];
  };
  const run = (corners: (i: number) => [number, number][]): [number, number][] => Array.from({ length: n }, (_, i) => corners(i)).flat();
  const last = n - 1;
  return {
    kind: 'hex', width: 100 * n, height: round(2 * STEP * last + 2 * SIDE), rows: n, cols: n, cells,
    neighbours(id) {
      if (!cells[id]) return [];
      const row = Math.floor(id / n);
      const col = id % n;
      return AROUND.map(([dr, dc]) => [row + dr, col + dc] as const).filter(([r, c]) => r >= 0 && r < n && c >= 0 && c < n).map(([r, c]) => r * n + c);
    },
    borders: [
      { side: 0, points: run((c) => [corner(0, c, 0), corner(0, c, 1)]) },
      { side: 0, points: run((c) => [corner(last, c, 4), corner(last, c, 3)]) },
      { side: 1, points: run((r) => [corner(r, 0, 0), corner(r, 0, 5), corner(r, 0, 4)]) },
      { side: 1, points: run((r) => [corner(r, last, 1), corner(r, last, 2), corner(r, last, 3)]) },
    ],
  };
}
