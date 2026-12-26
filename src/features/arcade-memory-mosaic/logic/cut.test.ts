import { describe, expect, it } from 'vitest';
import { edgeCount, edgePieces, isBorder, makeCut, pieceEdges, pieceOutline } from './cut';
import type { Side } from './cut';

const SHAPES = [[8, 12], [12, 8], [6, 8], [3, 4]] as const;

/** The outline side of `p` that faces `other`. */
function sideFacing(cols: number, outline: Side[], p: number, other: number): Side {
  if (other === p - cols) return outline[0];
  if (other === p + 1) return outline[1];
  if (other === p + cols) return outline[2];
  return outline[3];
}

function backwards(pts: number[]): number[] {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], pts[i + 1]);
  return out;
}

function sample(side: Side, count: number): Array<[number, number]> {
  const { pts } = side;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    if (side.kind === 'line') {
      out.push([pts[0] + u * (pts[2] - pts[0]), pts[1] + u * (pts[3] - pts[1])]);
      continue;
    }
    const k = Math.min(3, Math.floor(u * 4));
    const t = u * 4 - k;
    const m = 1 - t;
    const at = (d: number): number => {
      const o = k * 6 + d;
      return m * m * m * pts[o] + 3 * m * m * t * pts[o + 2] + 3 * m * t * t * pts[o + 4] + t * t * t * pts[o + 6];
    };
    out.push([at(0), at(1)]);
  }
  return out;
}

describe('shared edges', () => {
  it('gives both neighbours exactly the same curve, one of them backwards', { timeout: 30_000 }, () => {
    let compared = 0;
    for (const [cols, rows] of SHAPES) {
      for (let seed = 1; seed <= 50; seed++) {
        const cut = makeCut({ cols, rows, ch: 80 + (seed % 46), seed });
        const outlines = Array.from({ length: cut.n }, (_, p) => pieceOutline(cut, p));
        for (let e = 0; e < cut.e; e++) {
          const [a, b] = edgePieces(cut, e);
          const mine = sideFacing(cols, outlines[a], a, b).pts;
          const theirs = backwards(sideFacing(cols, outlines[b], b, a).pts);
          compared++;
          if (mine.length !== 26 || !mine.every((v, i) => v === theirs[i])) throw new Error(`edge ${e} differs (${cols}x${rows}, seed ${seed})`);
        }
      }
    }
    expect(compared).toBe(50 * (172 + 172 + 82 + 17));
  });

  it('closes every outline: each side starts where the last one ended', () => {
    const cut = makeCut({ cols: 6, rows: 8, ch: 100, seed: 7 });
    for (let p = 0; p < cut.n; p++) {
      const sides = pieceOutline(cut, p);
      sides.forEach((side, i) => {
        const next = sides[(i + 1) % 4].pts;
        expect(side.pts.slice(-2)).toEqual([next[0], next[1]]);
      });
    }
  });
});

describe('determinism and shape', () => {
  it('repeats for a seed and changes with it', () => {
    const spec = { cols: 4, rows: 6, ch: 89 };
    expect(makeCut({ ...spec, seed: 11 })).toEqual(makeCut({ ...spec, seed: 11 }));
    expect(makeCut({ ...spec, seed: 11 }).edges).not.toEqual(makeCut({ ...spec, seed: 12 }).edges);
  });

  it('keeps the outside of the picture a flat rectangle', () => {
    const cut = makeCut({ cols: 8, rows: 12, ch: 89, seed: 3 });
    for (let p = 0; p < cut.n; p++) {
      const c = p % 8;
      const r = (p - c) / 8;
      const [top, right, bottom, left] = pieceOutline(cut, p);
      if (r === 0) expect([top.kind, top.pts[1], top.pts[3]]).toEqual(['line', 0, 0]);
      if (r === 11) expect([bottom.kind, bottom.pts[1], bottom.pts[3]]).toEqual(['line', 12 * 89, 12 * 89]);
      if (c === 0) expect([left.kind, left.pts[0], left.pts[2]]).toEqual(['line', 0, 0]);
      if (c === 7) expect([right.kind, right.pts[0], right.pts[2]]).toEqual(['line', 800, 800]);
      expect(isBorder(cut, p)).toBe([top, right, bottom, left].some((s) => s.kind === 'line'));
    }
  });

  it('numbers edges one to one, and both lookups agree', () => {
    for (const [cols, rows] of [...SHAPES, [2, 6], [16, 6]] as const) {
      const cut = { cols, rows };
      const seen = new Map<number, string>();
      for (let p = 0; p < cols * rows; p++) {
        for (const { e, other } of pieceEdges(cut, p)) {
          const pair = [Math.min(p, other), Math.max(p, other)];
          expect(edgePieces(cut, e)).toEqual(pair);
          expect(seen.get(e) ?? pair.join()).toBe(pair.join());
          seen.set(e, pair.join());
        }
      }
      expect([...seen.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: edgeCount(cols, rows) }, (_, i) => i));
      expect(new Set(seen.values()).size).toBe(seen.size);
    }
  });

  // Six hundred cuts, 25 million pairs of points: give a busy machine time.
  it('never lets two sides of a piece touch', { timeout: 60_000 }, () => {
    let closest = Infinity;
    for (const ch of [80, 100, 125]) {
      for (let seed = 1; seed <= 200; seed++) {
        const cut = makeCut({ cols: 3, rows: 4, ch, seed: seed * 7919 });
        for (let p = 0; p < cut.n; p++) {
          const sides = pieceOutline(cut, p);
          const pts = sides.map((s) => sample(s, 24));
          for (let i = 0; i < 4; i++) {
            for (let j = i + 1; j < 4; j++) {
              const corner = j === i + 1 ? sides[j].pts : i === 0 && j === 3 ? sides[0].pts : null;
              const far = (q: [number, number]): boolean => !corner || (q[0] - corner[0]) ** 2 + (q[1] - corner[1]) ** 2 > 100;
              for (const a of pts[i]) {
                if (!far(a)) continue;
                for (const b of pts[j]) {
                  if (far(b)) closest = Math.min(closest, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
                }
              }
            }
          }
        }
      }
    }
    expect(Math.sqrt(closest)).toBeGreaterThanOrEqual(4);
  });
});
