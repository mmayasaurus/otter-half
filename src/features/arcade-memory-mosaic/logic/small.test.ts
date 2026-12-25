// Holds, view maths, sprite budget and the stopwatch.
import { describe, expect, it } from 'vitest';
import type { LiveMsg, Seat } from '../types';
import { ATLAS_MAX, SPRITE_BUDGET, atlasLayout, spritePlan } from './budget';
import { clockStep, isActive, isCounting } from './clock';
import { GRID_CANDIDATES } from './grid';
import { HOLD_MS, NO_HOLD, expire, holdActive, nextCounter, receive } from './holds';
import type { HoldState } from './holds';
import { makeTable } from './table';
import { clampView, edgePan, fitFrame, fitTable, panBy, scaleLimits, toScreen, toTable, zoomAt } from './view';

describe('holds', () => {
  const ctx = (nowMs: number, mySeat: Seat = 0, mine: number[] = []) => ({ puzzleId: 'p', nowMs, mySeat, iHold: (g: number) => mine.includes(g) });
  const grab = (n: number, g = 3): LiveMsg => ({ t: 'grab', p: 'p', n, g, ox: 1, oy: 2 });

  it('locks until five seconds after the last word', () => {
    let s: HoldState = receive(NO_HOLD, grab(1), ctx(100)).state;
    expect(holdActive(s.hold, 100 + HOLD_MS - 1)).toBe(true);
    expect(holdActive(s.hold, 100 + HOLD_MS)).toBe(false);
    s = receive(s, { t: 'drag', p: 'p', n: 2, g: 3, ox: 9, oy: 9 }, ctx(4000)).state;
    expect(expire(s, 100 + HOLD_MS).hold).toMatchObject({ g: 3, ox: 9 });
    expect(expire(s, 4000 + HOLD_MS).hold).toBeNull();
  });

  it('lets go on drop and cancel', () => {
    const held = receive(NO_HOLD, grab(1), ctx(0)).state;
    const dropped = receive(held, { t: 'drop', p: 'p', n: 2, g: 3, ox: 5, oy: 6, snapped: true }, ctx(1));
    expect(dropped.state.hold).toBeNull();
    expect(dropped.event).toEqual({ kind: 'dropped', g: 3, at: { ox: 5, oy: 6 }, snapped: true });
    expect(receive(held, { t: 'cancel', p: 'p', n: 2, g: 3 }, ctx(1)).state.hold).toBeNull();
  });

  it('ignores old counters and other puzzles', () => {
    const held = receive(NO_HOLD, grab(5), ctx(0)).state;
    expect(receive(held, { t: 'cancel', p: 'p', n: 5, g: 3 }, ctx(1))).toEqual({ state: held, event: null });
    expect(receive(held, { t: 'cancel', p: 'other', n: 9, g: 3 }, ctx(1)).event).toBeNull();
    expect(nextCounter(0, 500.7)).toBe(500);
    expect(nextCounter(500, 500)).toBe(501);
  });

  it('settles the same piece at the same moment by seat, on both phones', () => {
    const lower = receive(NO_HOLD, grab(1), ctx(0, 0, [3]));
    expect(lower.event).toEqual({ kind: 'keep' });
    expect(lower.state.hold).toBeNull();
    const higher = receive(NO_HOLD, grab(1), ctx(0, 1, [3]));
    expect(higher.event).toEqual({ kind: 'yield' });
    expect(higher.state.hold?.g).toBe(3);
  });
});

describe('view', () => {
  const t = makeTable({ cols: 6, rows: 8, cw: 100, ch: 100, n: 48 });
  const size = { w: 390, h: 600 };

  it('fits the table and the frame', () => {
    const all = fitTable(size, t);
    const tl = toScreen(all, t.left, t.top);
    const br = toScreen(all, t.right, t.bottom);
    expect(tl.x).toBeGreaterThanOrEqual(-1e-6);
    expect(tl.y).toBeGreaterThanOrEqual(-1e-6);
    expect(br.x).toBeLessThanOrEqual(size.w + 1e-6);
    expect(br.y).toBeLessThanOrEqual(size.h + 1e-6);
    const frame = fitFrame(size, t);
    expect(frame.s).toBeGreaterThan(all.s);
    expect(toScreen(frame, 300, 400).x).toBeCloseTo(195);
  });

  it('keeps the point under the fingers still', () => {
    const start = fitFrame(size, t);
    const under = toTable(start, 200, 280);
    const zoomed = zoomAt(start, 200, 280, 1.5, size, t);
    expect(zoomed.s).toBeCloseTo(Math.min(1.4, start.s * 1.5));
    expect(toScreen(zoomed, under.x, under.y).x).toBeCloseTo(200);
    expect(toScreen(zoomed, under.x, under.y).y).toBeCloseTo(280);
  });

  it('clamps zoom and pan', () => {
    const { min, max } = scaleLimits(size, t);
    expect(clampView({ s: 99, x: 0, y: 0 }, size, t).s).toBe(max);
    expect(clampView({ s: 0, x: 0, y: 0 }, size, t).s).toBe(min);
    const far = panBy({ s: 1, x: 0, y: 0 }, -99999, 99999, size, t);
    expect(far.x + size.w).toBeCloseTo(t.right);
    expect(far.y).toBeCloseTo(t.top);
  });

  it('pans only near an edge, faster the deeper', () => {
    expect(edgePan(200, 390)).toBe(0);
    expect(edgePan(0, 390)).toBe(-480);
    expect(edgePan(372, 390)).toBe(240);
    expect(edgePan(500, 390)).toBe(480);
  });
});

describe('sprite budget', () => {
  const grids = Object.values(GRID_CANDIDATES).flat().flatMap(([cols, rows]) => [80, 100, 125].map((ch) => ({ cols, rows, ch })));

  it('never exceeds the source, the cap or the budget', () => {
    for (const g of grids) {
      for (const src of [0.6, 2, 99]) {
        const p = spritePlan(g, src);
        expect(p.q).toBeLessThanOrEqual(Math.min(src, 4));
        expect(g.cols * g.rows * p.sw * p.sh).toBeLessThanOrEqual(SPRITE_BUDGET);
        expect(p.texW * p.texH).toBeLessThan(2_600_000);
      }
    }
  });

  it('gives every sprite its own place in a canvas a phone accepts', () => {
    for (const g of grids) {
      const p = spritePlan(g, 99);
      const n = g.cols * g.rows;
      const { atlases, cells } = atlasLayout(n, p.sw, p.sh);
      expect(new Set(cells.map((c) => `${c.atlas}:${c.x}:${c.y}`)).size).toBe(n);
      for (const c of cells) {
        expect(c.x + p.sw).toBeLessThanOrEqual(atlases[c.atlas].w);
        expect(c.y + p.sh).toBeLessThanOrEqual(atlases[c.atlas].h);
      }
      for (const a of atlases) expect(Math.max(a.w, a.h)).toBeLessThanOrEqual(ATLAS_MAX);
    }
    const count = (cols: number, rows: number): number => {
      const p = spritePlan({ cols, rows, ch: 100 }, 99);
      return atlasLayout(cols * rows, p.sw, p.sh).atlases.length;
    };
    expect([count(3, 4), count(8, 12)]).toEqual([3, 2]);
  });
});

describe('stopwatch', () => {
  it('counts on one phone when both puzzle, and on mine when I am alone', () => {
    expect([isCounting(true, true, 0), isCounting(true, true, 1)]).toEqual([true, false]);
    expect([isCounting(true, false, 1), isCounting(false, false, 0)]).toEqual([true, false]);
  });

  it('rests after a minute without a touch, when paused, hidden or finished', () => {
    const on = { visible: true, paused: false, done: false, lastTouchMs: 0, nowMs: 59_999 };
    expect(isActive(on)).toBe(true);
    expect(isActive({ ...on, nowMs: 60_000 })).toBe(false);
    expect([{ visible: false }, { paused: true }, { done: true }].some((x) => isActive({ ...on, ...x }))).toBe(false);
  });

  it('never counts a long frame as more than a second', () => {
    expect([clockStep(true, 16), clockStep(true, 90_000), clockStep(false, 16), clockStep(true, -5)]).toEqual([16, 1000, 0, 0]);
  });
});
