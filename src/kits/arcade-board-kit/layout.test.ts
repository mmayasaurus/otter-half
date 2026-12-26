import { describe, expect, it } from 'vitest';
import {
  DRAG_LIFT_PX, MIN_TOUCH_CELL, cellAtPoint, cellCenter, cellRect, dragLift, fitBoard, hexCellAtPoint, liftedAnchor,
} from './layout';
import { shapeAt } from './shapes';

describe('fitBoard', () => {
  it('reproduces the worked examples', () => {
    expect(fitBoard({ cols: 8, rows: 14 }, { w: 390, h: 600 })).toEqual({
      cell: 41, w: 328, h: 574, x: 31, y: 13, cols: 8, rows: 14, hex: false, rowPitch: 41,
    });
    expect(fitBoard({ cols: 9, rows: 10 }, { w: 390, h: 520 }, { hex: true })).toEqual({
      cell: 38, rowPitch: 33, w: 361, h: 335, x: 15, y: 93, cols: 9, rows: 10, hex: true,
    });
  });

  it('clamps the cell and aligns', () => {
    const area = { w: 390, h: 600 };
    expect(fitBoard({ cols: 3, rows: 3 }, area).cell).toBe(56);
    expect(fitBoard({ cols: 3, rows: 3 }, area, { maxCell: 90 }).cell).toBe(90);
    expect(fitBoard({ cols: 60, rows: 60 }, area).cell).toBe(12);
    expect(fitBoard({ cols: 3, rows: 3 }, area, { align: 'top' }).y).toBe(8);
    expect(fitBoard({ cols: 3, rows: 3 }, area, { align: 'bottom', pad: 20 }).y).toBe(600 - 20 - 168);
  });

  it('always gives whole pixels, an even hex cell and a hex board that fits', () => {
    for (let w = 300; w < 430; w += 7) {
      for (let h = 180; h < 700; h += 37) {
        const l = fitBoard({ cols: 9, rows: 11 }, { w, h }, { hex: true });
        expect([l.x, l.y, l.w, l.h, l.cell, l.rowPitch].every(Number.isInteger)).toBe(true);
        expect(l.cell % 2).toBe(0);
        expect(l.w).toBeLessThanOrEqual(w - 16);
        expect(l.h).toBeLessThanOrEqual(h - 16);
      }
    }
  });
});

describe('fitBoard in a fractional area', () => {
  it.each(['center', 'top', 'bottom'] as const)('still lands on whole pixels, aligned %s', (align) => {
    for (const hex of [false, true]) {
      for (const pad of [8, 12.5]) {
        const area = { w: 389.5, h: 523.4 };
        const l = fitBoard({ cols: 8, rows: 8 }, area, { align, hex, pad });
        expect([l.x, l.y, l.w, l.h, l.cell, l.rowPitch].every(Number.isInteger)).toBe(true);
        const exact = { center: (area.h - l.h) / 2, top: pad, bottom: area.h - pad - l.h }[align];
        expect(Math.abs(l.y - exact)).toBeLessThanOrEqual(0.5);
      }
    }
  });
});

describe('points and cells', () => {
  it('maps every square centre to its own cell and rejects points outside', () => {
    const l = fitBoard({ cols: 7, rows: 9 }, { w: 390, h: 520 });
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 7; col++) {
        const c = cellCenter(l, col, row);
        const r = cellRect(l, col, row);
        expect(cellAtPoint(l, c.x, c.y)).toEqual({ col, row });
        expect(cellAtPoint(l, r.x, r.y)).toEqual({ col, row });
        expect(r.x + r.w / 2).toBe(c.x);
      }
    }
    expect(cellAtPoint(l, l.x + l.w, l.y)).toBeNull();
    expect(cellAtPoint(l, l.x, l.y + l.h)).toBeNull();
    expect(cellAtPoint(l, l.x - 0.1, l.y)).toBeNull();
  });

  it('maps every hex centre (and points near it) to its own cell', () => {
    const l = fitBoard({ cols: 9, rows: 10 }, { w: 390, h: 520 }, { hex: true });
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 9; col++) {
        const c = cellCenter(l, col, row);
        for (let a = 0; a < 8; a++) {
          const d = l.cell * 0.4;
          expect(hexCellAtPoint(l, c.x + d * Math.cos(a * 0.785), c.y + d * Math.sin(a * 0.785))).toEqual({ col, row });
        }
        expect(hexCellAtPoint(l, c.x, c.y)).toEqual({ col, row });
      }
    }
    expect(cellCenter(l, 0, 1).x - cellCenter(l, 0, 0).x).toBe(l.cell / 2);
    expect(hexCellAtPoint(l, l.x - l.cell, l.y)).toBeNull();
    expect(hexCellAtPoint(l, l.x + l.w / 2, l.y + l.h + l.cell)).toBeNull();
  });
});

describe('dragging', () => {
  it('lifts pieces above a finger but not above a mouse', () => {
    expect([dragLift(), dragLift('touch'), dragLift('pen'), dragLift('mouse')]).toEqual([48, 48, 48, 0]);
    expect([DRAG_LIFT_PX, MIN_TOUCH_CELL]).toEqual([48, 32]);
  });

  it('anchors the box centred above the pointer', () => {
    const l = fitBoard({ cols: 8, rows: 14 }, { w: 390, h: 600 });
    const tee = shapeAt('tee'); // 3 x 2
    const px = l.x + 3.5 * l.cell;
    const py = l.y + 6 * l.cell;
    expect(liftedAnchor(l, tee, px, py, 'mouse')).toEqual({ col: 2, row: 4 });
    expect(liftedAnchor(l, tee, px, py + DRAG_LIFT_PX, 'touch')).toEqual({ col: 2, row: 4 });
    expect(liftedAnchor(l, tee, l.x, l.y, 'mouse')).toEqual({ col: -1, row: -2 });
  });
});
