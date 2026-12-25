import { describe, expect, it } from 'vitest';
import { PANES } from './content/panes';
import {
  capacityOf, cellQuad, cellShape, centroid, facetOf, fillOrder, locate, nearestCell, orderOf, paneFor, panesOf, scaleTo, validateTemplate,
  VERTEX_JITTER, vertexOf, viewBoxOf, type Point,
} from './mosaic';
import { piece } from './testPiece';

const inside = ([x, y]: Point, poly: Point[]): boolean => {
  const sides = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  });
  return sides.every((s) => s >= -1e-9) || sides.every((s) => s <= 1e-9);
};

describe('templates', () => {
  it.each(PANES.map((t) => [t.id, t] as const))('%s is a sound pane', (_id, t) => {
    expect(validateTemplate(t)).toEqual([]);
  });
  it('are twelve, with ids and titles of their own, and start small', () => {
    expect(PANES).toHaveLength(12);
    expect(new Set(PANES.map((t) => t.id)).size).toBe(12);
    expect(new Set(PANES.map((t) => t.title)).size).toBe(12);
    expect(capacityOf(PANES[0])).toBe(26);
    expect(capacityOf(PANES[1])).toBe(32);
    const caps = PANES.map(capacityOf);
    expect(Math.max(...caps)).toBe(64);
    caps.slice(1).forEach((c, i) => expect(c).toBeGreaterThanOrEqual(caps[i] - 3));
  });
  it('are refused when broken', () => {
    const t = (rows: string[]) => validateTemplate({ id: 'x', title: 'x', rows });
    expect(t(['#.#'])).toEqual(['not connected']);
    expect(t(['#.', '.#'])).toEqual(['not connected']);
    expect(t(['##', '#'])).toEqual(['uneven rows']);
    expect(t(['#########'])).toEqual(['width']);
    expect(t(Array(10).fill('#'))).toEqual(['row count']);
    expect(t(['..'])).toEqual(['empty']);
    expect(t(['#o'])).toEqual(['unknown mark']);
  });
});

describe('filling', () => {
  it('rises like a tide: bottom row left to right, the next right to left', () => {
    const pebble = fillOrder(PANES[0]);
    expect(pebble.slice(0, 6)).toEqual([[1, 4], [2, 4], [3, 4], [4, 4], [5, 3], [4, 3]]);
    expect(pebble.at(-1)).toEqual([4, 0]);
    const wave = fillOrder(PANES[1]);
    expect(wave.slice(6, 10)).toEqual([[6, 5], [7, 5], [7, 4], [6, 4]]);
    expect(wave.slice(16, 21)).toEqual([[1, 3], [2, 3], [3, 3], [6, 3], [7, 3]]);
  });
  it('orders by when a piece was turned over, then by id, whatever comes in first', () => {
    const [a, b, c] = [piece({ id: 'a', openedAt: 5 }), piece({ id: 'b', openedAt: 5 }), piece({ id: 'c', openedAt: 4 })];
    expect(orderOf([b, piece(), a, c])).toEqual([c, a, b]);
  });
  it('locates pieces at the edges of panes and past the twelfth', () => {
    expect(locate(0)).toEqual({ pane: 0, cell: 0 });
    expect(locate(25)).toEqual({ pane: 0, cell: 25 });
    expect(locate(26)).toEqual({ pane: 1, cell: 0 });
    expect(locate(58)).toEqual({ pane: 2, cell: 0 });
    const total = PANES.reduce((s, t) => s + capacityOf(t), 0);
    expect(locate(total - 1)).toEqual({ pane: 11, cell: capacityOf(PANES[11]) - 1 });
    expect(locate(total)).toEqual({ pane: 12, cell: 0 });
    expect(paneFor(12)).toBe(PANES[3]);
    expect(paneFor(20)).toBe(PANES[11]);
    expect(paneFor(21)).toBe(PANES[3]);
  });
  it('splits the mosaic into full panes and one in progress, agreeing with locate', () => {
    expect(panesOf([])).toMatchObject([{ k: 0, pieces: [], full: false }]);
    const all = orderOf(Array.from({ length: 60 }, (_, i) => piece({ openedAt: i + 1 })));
    const panes = panesOf(all);
    expect(panes.map((p) => [p.k, p.pieces.length, p.full])).toEqual([[0, 26, true], [1, 32, true], [2, 2, false]]);
    all.forEach((t, i) => expect(panes[locate(i).pane].pieces[locate(i).cell]).toBe(t));
    expect(panesOf(all.slice(0, 26)).map((p) => p.full)).toEqual([true, false]);
  });
});

describe('tiles', () => {
  it('nudge every corner the same way each time, within bounds, and differently per pane', () => {
    for (let x = 0; x <= 8; x++) {
      for (let y = 0; y <= 9; y++) {
        const [px, py] = vertexOf(PANES[2], x, y);
        expect(vertexOf(PANES[2], x, y)).toEqual([px, py]);
        expect(Math.abs(px - x * 10)).toBeLessThanOrEqual(VERTEX_JITTER);
        expect(Math.abs(py - y * 10)).toBeLessThanOrEqual(VERTEX_JITTER);
      }
    }
    expect(vertexOf(PANES[2], 1, 1)).not.toEqual(vertexOf(PANES[3], 1, 1));
  });
  it('stay inside their own corners, so neighbours never overlap', () => {
    for (const t of PANES) {
      for (const cell of fillOrder(t)) {
        const quad = cellQuad(t, cell);
        const shape = cellShape(t, cell);
        for (const p of [...shape, ...facetOf(shape), ...scaleTo(shape, centroid(shape), 0.55)]) expect(inside(p, quad)).toBe(true);
      }
    }
  });
  it('are found by a touch nearby, and only filled ones', () => {
    const t = PANES[0];
    const [cx, cy] = centroid(cellQuad(t, fillOrder(t)[1]));
    expect(nearestCell(t, 3, [cx + 2, cy + 1], 7)).toBe(1);
    expect(nearestCell(t, 1, [cx, cy], 7)).toBe(-1);
    expect(nearestCell(t, 0, [cx, cy], 70)).toBe(-1);
    expect(viewBoxOf(t)).toEqual({ x: -3, y: -3, w: 66, h: 56 });
  });
});
