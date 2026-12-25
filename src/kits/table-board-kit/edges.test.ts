import { describe, expect, it } from 'vitest';
import { diamond } from './EdgeGrid';
import { allEdges, boxesOfEdge, edgeAt, edgeHitPx, edgeMid, edgeName, edgesOfBox, parseEdge, type Edge } from './edges';

const parsed = (id: string): Edge => parseEdge(5, 5, id) as Edge;

it('5 by 5 has 60 edges, each once', () => {
  expect(new Set(allEdges(5, 5)).size).toBe(60);
  expect(allEdges(2, 3)).toHaveLength(3 * 3 + 2 * 4);
});

it('boxesOfEdge and edgesOfBox agree', () => {
  for (let box = 0; box < 25; box++) for (const id of edgesOfBox(5, 5, box)) expect(boxesOfEdge(5, 5, id)).toContain(box);
  for (const id of allEdges(5, 5)) for (const box of boxesOfEdge(5, 5, id)) expect(edgesOfBox(5, 5, box)).toContain(id);
  expect(boxesOfEdge(5, 5, 'h:0:2')).toEqual([2]);
  expect(boxesOfEdge(5, 5, 'v:1:2')).toEqual([6, 7]);
  expect(edgesOfBox(5, 5, 7)).toEqual(['h:1:2', 'v:1:3', 'h:2:2', 'v:1:2']);
  expect(boxesOfEdge(5, 5, 'v:9:9')).toEqual([]);
  expect(() => edgesOfBox(5, 5, 25)).toThrow(RangeError);
});

describe('edgeAt', () => {
  it('finds every edge at its middle', () => {
    for (const id of allEdges(5, 5)) expect(edgeAt(5, 5, ...edgeMid(parsed(id)))).toBe(id);
  });
  it('reaches into the padding at the border', () => {
    expect(edgeAt(5, 5, 70, 1)).toBe('h:0:0');
    expect(edgeAt(5, 5, 539, 470)).toBe('v:4:5');
  });
  it('says nothing where nobody could say which line was meant', () => {
    expect(edgeAt(5, 5, 70, 70)).toBeNull();
    expect(edgeAt(5, 5, 120, 120)).toBeNull();
    expect(edgeAt(5, 5, 20, 20)).toBeNull();
    expect(edgeAt(5, 5, -1, 70)).toBeNull();
    expect(edgeAt(5, 5, 70, 541)).toBeNull();
    expect(edgeAt(5, 5, 82, 70)).toBe('v:0:1');
  });
});

it('edgeHitPx matches the table', () => {
  expect([3, 5, 6].map((c) => edgeHitPx(c))).toEqual([68, 42, 36]);
  expect([3, 5, 6].map((c) => edgeHitPx(c, 398))).toEqual([82, 52, 43]);
  expect(edgeHitPx(5)).toBeGreaterThanOrEqual(40);
});

it('names every edge differently, from the box it belongs to', () => {
  const names = allEdges(5, 5).map((id) => edgeName(5, 5, id));
  expect(new Set(names).size).toBe(60);
  expect(edgeName(5, 5, 'h:1:2')).toBe('above row 2, box 3');
  expect(edgeName(5, 5, 'v:0:3')).toBe('left of row 1, box 4');
  expect(edgeName(5, 5, 'h:5:0')).toBe('below row 5, box 1');
  expect(edgeName(5, 5, 'v:0:5')).toBe('right of row 1, box 5');
  expect(edgeName(5, 5, 'nonsense')).toBe('nonsense');
});

it('keeps every button inside the board', () => {
  for (const id of allEdges(5, 5)) {
    const d = diamond(parsed(id), 540, 540);
    expect(d.x).toBeGreaterThanOrEqual(0);
    expect(d.y).toBeGreaterThanOrEqual(0);
    expect(d.x + d.w).toBeLessThanOrEqual(540);
    expect(d.y + d.h).toBeLessThanOrEqual(540);
  }
});
