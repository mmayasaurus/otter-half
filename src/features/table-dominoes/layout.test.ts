import { describe, expect, it } from 'vitest';
import { fork, nextInt } from '@/kits/table-core-kit';
import type { Seat, SeedCursor } from '@/kits/table-core-kit';
import { CARD_HEIGHT, GAP, MARKER, STRIP, UNITS, chainHeight, fit, halfSize, layout, markerAt, rackShape, toPx, turnOf } from './layout';
import type { Placed } from './layout';
import { CLASSIC, game } from './rules';
import type { DominoState, LineTile } from './rules';
import { idOf } from './tiles';

const t = (l: number, r: number): LineTile => ({ id: idOf(Math.max(l, r), Math.min(l, r)), l, r });
const where = (p: Placed): number[] => [p.x, p.y, p.dir];
const overlaps = (a: Placed, b: Placed): boolean => {
  const [p, q] = [halfSize(a), halfSize(b)];
  return Math.abs(a.x - b.x) < p.w + q.w - 1e-9 && Math.abs(a.y - b.y) < p.h + q.h - 1e-9;
};

describe('golden layouts', () => {
  it('L1: a right arm round its first corner', () => {
    const laid = layout([t(6, 6), t(6, 5), t(5, 4), t(4, 3), t(3, 2), t(2, 1)], 0, 12);
    expect(laid.tiles.map(where)).toEqual([[5.5, 0, 0], [7, 0, 0], [9, 0, 0], [11, 0, 0], [11.5, 1.5, 90], [11, 3, 180]]);
    expect(laid.tiles.map((p) => p.cross)).toEqual([true, false, false, false, false, false]);
    expect([laid.slots.R.x, laid.slots.R.y, laid.slots.L.x, laid.slots.L.y]).toEqual([9, 3, 4, 0]);
    expect([laid.top, laid.bottom]).toEqual([-1, 3.5]);
  });
  it('L2: twenty-two tiles', () => {
    const line = '00 05 55 52 21 14 43 31 11 15 56 64 42 22 20 01 16 66 60 04 44 45'.split(' ').map((x) => t(Number(x[0]), Number(x[1])));
    const laid = layout(line, 17, 12);
    const find = (hi: number, lo: number): Placed => laid.tiles.find((p) => p.id === idOf(hi, lo))!;
    expect([find(1, 1).x, find(1, 1).y, find(1, 1).cross]).toEqual([11.5, -3, true]);
    expect([find(2, 0).x, find(2, 0).y]).toEqual([1.5, -1.5]);
    expect([find(5, 4).x, find(5, 4).y]).toEqual([10.5, 2]);
    expect([laid.slots.R.x, laid.slots.R.y, laid.slots.L.x, laid.slots.L.y]).toEqual([10, 3.5, 0.5, -8.5]);
    expect([laid.top, laid.bottom]).toEqual([-9.5, 4]);
    expect(laid.tiles.map((p) => p.id)).toEqual(line.map((x) => x.id));
  });
});

describe('any chain', () => {
  it('fits, never overlaps, and never moves a tile that lies', () => {
    let cur: SeedCursor = { seed: 'snake', n: 0 };
    let smallest = 99;
    let checked = 0;
    for (let g = 0; checked < 2000; g++) {
      const W = [328, 358, 398][g % 3]!;
      const H = [400, 436, 520, 640][g % 4]!;
      let s: DominoState = game.setup({ ...CLASSIC, target: 1 }, fork({ seed: `lay${g}`, n: 0 }, 'x'), { firstSeat: 0 } as never);
      while (s.phase === 'play') {
        const h = chainHeight(H, rackShape(Math.max(1, s.hands[0].length), W).height, false);
        const f = fit(s.line, s.start, W, h);
        checked += 1;
        smallest = Math.min(smallest, f.u);
        expect(f.scrolls).toBe(false);
        const every = [...f.tiles, f.slots.L, f.slots.R];
        every.forEach((a, i) => {
          const { w } = halfSize(a);
          expect(a.x - w).toBeGreaterThanOrEqual(-1e-9);
          expect(a.x + w).toBeLessThanOrEqual(f.C + 1e-9);
          for (const b of every.slice(i + 1)) if (overlaps(a, b)) throw new Error(`overlap in game ${g}: ${JSON.stringify([a, b])}`);
        });
        const px = toPx(f, W, h);
        const [l, r] = [markerAt(px(f.slots.L), W, h), markerAt(px(f.slots.R), W, h)];
        expect(Math.max(Math.abs(l.x - r.x), Math.abs(l.y - r.y))).toBeGreaterThanOrEqual(MARKER);
        const seat = s.turn as Seat;
        const legal = game.legalMoves(s, seat);
        const [i, next] = nextInt(cur, legal.length);
        cur = next;
        const after = game.apply(s, legal[i]!, seat).state;
        const again = layout(after.line, after.start, f.C);
        for (const p of f.tiles) expect(where(again.tiles.find((q) => q.id === p.id)!)).toEqual(where(p));
        s = after;
      }
    }
    expect(smallest).toBeGreaterThanOrEqual(12);
  });
});

describe('sizes', () => {
  it('takes the biggest size that fits, never above the cap', () => {
    const line = [t(6, 6), t(6, 5)];
    expect(fit(line, 0, 328, 230).u).toBe(UNITS[0]);
    expect(fit(line, 0, 328, 230, 18).u).toBe(18);
    const tight = fit([t(6, 6), t(6, 5), t(5, 4), t(4, 3), t(3, 2), t(2, 1), t(1, 0), t(0, 0)], 0, 80, 40);
    expect([tight.u, tight.scrolls]).toEqual([12, true]);
  });
  it('keeps markers inside', () => {
    expect(markerAt({ x: 2, y: 500 }, 328, 200)).toEqual({ x: 24, y: 176 });
  });
  it('turns a crosswise double and a standing tile', () => {
    expect(turnOf({ cross: true, dir: 0 })).toBe(90);
    expect(turnOf({ cross: false, dir: 90 })).toBe(90);
  });
  it('gives every hand a tap box of at least 44 px', () => {
    for (let n = 1; n <= 21; n++) {
      const shape = rackShape(n, 328);
      expect(shape.box.w).toBeGreaterThanOrEqual(44);
      expect(shape.box.h).toBeGreaterThanOrEqual(44);
      expect(shape.tile.w).toBeLessThanOrEqual(shape.box.w);
      expect(shape.rows * shape.box.h + (shape.rows - 1) * GAP).toBeLessThanOrEqual(shape.height + 2);
      expect(shape.rows * shape.cols).toBeGreaterThanOrEqual(n);
    }
    expect([1, 6, 7, 12, 13, 20].map((n) => rackShape(n, 328).height)).toEqual([96, 96, 168, 168, 208, 208]);
    expect(chainHeight(436, 96, true)).toBe(436 - STRIP - CARD_HEIGHT - 12);
  });
});
