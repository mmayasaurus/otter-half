import { describe, expect, it } from 'vitest';
import { COPY, CONSTRAINT_PRESETS } from './constants';
import {
  admitPoint, allowance, allowedColors, allowedWidths, canStartStroke, eraserAllowed, isAccidentalTouch, strokeCap, violations,
} from './constraints';
import { emptyDrawing, inkUsed } from './drawing';
import { strokeDuration } from './geometry';
import { PadEngine, readValue } from './padEngine';
import type { PadPort } from './padEngine';
import type { DrawConstraints, Drawing, DrawTool, PadLimit, Stroke } from './types';

const TOOL: DrawTool = { color: 1, width: 1, erase: false };

function rig(constraints?: DrawConstraints, value: Drawing = emptyDrawing()) {
  let time = 1000;
  const limits: PadLimit[] = [];
  const out: Drawing[] = [];
  const calls: string[] = [];
  const pad = new PadEngine(value, constraints, () => time);
  const port: PadPort = {
    point: () => calls.push('point'),
    settled: () => calls.push('settled'),
    repaint: () => calls.push('repaint'),
    wiped: () => calls.push('wiped'),
    emit: (d) => out.push(d),
    limit: (l) => limits.push(l),
    update: () => undefined,
  };
  pad.port = port;
  const wait = (ms: number): void => {
    time += ms;
  };
  /** a straight line of `steps` samples, 10 ms apart */
  const line = (x0: number, y0: number, x1: number, y1: number, steps = 10, tool: DrawTool = TOOL): boolean => {
    if (!pad.down(x0, y0, time, tool)) return false;
    for (let i = 1; i <= steps; i++) {
      wait(10);
      pad.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, time);
    }
    pad.up();
    return true;
  };
  return { pad, limits, out, calls, wait, line, at: () => time };
}

describe('constraints', () => {
  it('offers only what the rules allow', () => {
    expect(allowedColors()).toHaveLength(8);
    expect(allowedColors({ colors: [4, 1, 4, 99] })).toEqual([4, 1]);
    expect(allowedColors({ colors: [] })).toEqual([0]);
    expect(allowedWidths({ widths: [2] })).toEqual([2]);
    expect(eraserAllowed({ maxMs: 5 })).toBe(true);
    for (const c of [{ maxStrokes: 3 }, { noLift: true }, { inkBudget: 10 }]) expect(eraserAllowed(c)).toBe(false);
    expect(strokeCap({ noLift: true, maxStrokes: 4 })).toBe(1);
  });
  it('names the limit that refuses a stroke, time first', () => {
    const one: Drawing = { ...emptyDrawing(), strokes: [{ color: 0, width: 0, t: 0, pts: [0, 0, 0, 90, 0, 10] }] };
    expect(canStartStroke(one, { maxStrokes: 1 }, 0)).toBe('strokes');
    expect(canStartStroke(one, { noLift: true }, 0)).toBe('lift');
    expect(canStartStroke(one, { inkBudget: 100 }, 0)).toBe('ink');
    expect(canStartStroke(one, { maxMs: 10, maxStrokes: 1 }, 10)).toBe('time');
    expect(canStartStroke(one, undefined, 0)).toBeNull();
    expect(allowance(one, { maxStrokes: 3, maxMs: 50, inkBudget: 100 }, 20)).toEqual({ strokes: 2, ms: 30, ink: 10 });
    expect(allowance(one, undefined, 0)).toEqual({});
  });
  it('cuts a line exactly where the ink runs out and scales its time', () => {
    const active: Stroke = { color: 0, width: 0, t: 0, pts: [] };
    const c = { inkBudget: 50 };
    expect(admitPoint(emptyDrawing(), active, 0, 0, 0, c)).toEqual({ accepted: true, ended: null });
    expect(admitPoint(emptyDrawing(), active, 100, 0, 200, c)).toEqual({ accepted: true, ended: 'ink' });
    expect(active.pts).toEqual([0, 0, 0, 50, 0, 100]);
  });
  it('skips points closer than 3 u', () => {
    const active: Stroke = { color: 0, width: 0, t: 0, pts: [10, 10, 0] };
    expect(admitPoint(emptyDrawing(), active, 12, 10, 5).accepted).toBe(false);
    expect(admitPoint(emptyDrawing(), active, 13, 10, 9).accepted).toBe(true);
    expect(active.pts.slice(3)).toEqual([13, 10, 9]);
  });
  it('forgives a slip only when it would cost something', () => {
    const slip: Stroke = { color: 0, width: 0, t: 0, pts: [10, 10, 0, 15, 10, 20] };
    expect(isAccidentalTouch(slip, 1, { noLift: true })).toBe(true);
    expect(isAccidentalTouch(slip, 1, { maxStrokes: 3, undo: false })).toBe(true);
    expect(isAccidentalTouch(slip, 1, { maxStrokes: 3 })).toBe(false);
    expect(isAccidentalTouch({ ...slip, pts: [10, 10, 0, 15, 10, 200] }, 1, { noLift: true })).toBe(false);
  });
  it('lists every broken rule, and none for a legal drawing', () => {
    const d: Drawing = {
      v: 1, aspect: 1, ms: 9000,
      strokes: [
        { color: 0, width: 0, t: 0, pts: [0, 0, 0, 900, 0, 100] },
        { color: 2, width: 1, t: 200, pts: [5, 5, 0] },
        { color: 0, width: 0, t: 8000, pts: [5, 5, 0], erase: true },
      ],
    };
    expect(violations(d, { maxStrokes: 2, noLift: true, inkBudget: 100, maxMs: 500, colors: [0], widths: [0] })).toEqual([
      'strokes', 'lift', 'ink', 'time', 'color', 'width', 'eraser',
    ]);
    expect(violations(d, {})).toEqual([]);
  });
});

describe('PadEngine', () => {
  it('draws, simplifies, times and commits', () => {
    const r = rig();
    r.line(100, 100, 500, 100);
    r.wait(700);
    r.line(100, 300, 500, 300);
    const d = r.pad.drawing;
    expect(d.strokes.map((s) => s.pts)).toEqual([[100, 100, 0, 500, 100, 100], [100, 300, 0, 500, 300, 100]]);
    expect(d.strokes[1].t).toBe(800);
    expect(d.ms).toBe(900);
    expect(r.out).toHaveLength(2);
    expect(r.out[1]).toBe(d);
    expect(readValue(d)).toEqual(d);
  });
  it('allows one finger and keeps a dot', () => {
    const r = rig();
    expect(r.pad.down(5, 5, r.at(), TOOL)).toBe(true);
    expect(r.pad.down(50, 50, r.at(), TOOL)).toBe(false);
    r.pad.up();
    expect(r.pad.drawing.strokes[0].pts).toEqual([5, 5, 0]);
  });
  it('refuses the ninth line of eight and says so', () => {
    const r = rig({ maxStrokes: 8 });
    for (let i = 0; i < 8; i++) expect(r.line(10, 100 * i, 300, 100 * i)).toBe(true);
    expect(r.line(10, 900, 300, 900)).toBe(false);
    expect(r.limits).toEqual(['strokes']);
    r.pad.undo();
    expect(r.line(10, 900, 300, 900)).toBe(true);
    expect(r.pad.drawing.strokes).toHaveLength(8);
  });
  it('allows a single line without lifting, and forgives a slip', () => {
    const r = rig({ noLift: true });
    r.pad.down(10, 10, r.at(), TOOL);
    r.wait(40);
    r.pad.up();
    expect(r.pad.drawing.strokes).toHaveLength(0);
    expect(r.out).toHaveLength(0);
    expect(r.line(10, 10, 600, 10)).toBe(true);
    expect(r.line(10, 50, 600, 50)).toBe(false);
    expect(r.limits).toEqual(['lift']);
  });
  it('stops the ink within 2 u of the budget, whatever the line does', () => {
    const r = rig({ inkBudget: 1000 });
    r.pad.down(500, 500, r.at(), TOOL);
    for (let i = 1; r.pad.active && i < 900; i++) {
      r.wait(8);
      r.pad.move(500 + Math.cos(i / 9) * i * 0.9, 500 + Math.sin(i / 9) * i * 0.9, r.at());
    }
    expect(r.limits).toEqual(['ink']);
    expect(Math.abs(inkUsed(r.pad.drawing) - 1000)).toBeLessThanOrEqual(2);
    expect(r.pad.inkLeft()).toBe(0);
    expect(violations(r.pad.drawing, { inkBudget: 1000 })).toEqual([]);
    expect(r.line(0, 0, 50, 50)).toBe(false);
  });
  it('locks at the time limit and commits the line in progress, once', () => {
    const r = rig({ maxMs: 1000 });
    r.pad.down(10, 10, r.at(), TOOL);
    for (let i = 1; i <= 20; i++) {
      r.wait(45);
      r.pad.move(10 + i * 20, 10, r.at());
    }
    r.wait(101);
    r.pad.expire();
    r.pad.expire();
    expect(r.limits).toEqual(['time']);
    expect(r.pad.drawing.strokes).toHaveLength(1);
    expect(r.pad.drawing.ms).toBe(1000);
    expect(r.pad.state()).toMatchObject({ timeUp: true, canUndo: false, canClear: false });
    expect(r.line(0, 0, 90, 90)).toBe(false);
    expect(r.limits).toEqual(['time']);
    expect(violations(r.pad.drawing, { maxMs: 1000 })).toEqual([]);
  });
  it('undoes one line at a time, brings a cleared page back, and does neither mid-line', () => {
    const r = rig();
    for (const y of [100, 200, 300]) r.line(10, y, 300, y);
    r.pad.undo();
    expect(r.pad.drawing.strokes).toHaveLength(2);
    r.pad.clear();
    expect(r.pad.drawing.strokes).toHaveLength(0);
    r.pad.undo();
    expect(r.pad.drawing.strokes).toHaveLength(2);
    r.pad.down(10, 10, r.at(), TOOL);
    r.pad.undo();
    r.pad.clear();
    expect(r.pad.drawing.strokes).toHaveLength(2);
    r.pad.up();
    r.pad.clear();
    r.line(10, 10, 90, 90);
    r.pad.undo();
    r.pad.undo();
    expect(r.pad.drawing.strokes).toHaveLength(0);
  });
  it('has no undo or clear under undo: false, but the caller may still clear', () => {
    const r = rig({ undo: false });
    r.line(10, 10, 300, 10);
    r.pad.undo();
    r.pad.clear();
    expect(r.pad.drawing.strokes).toHaveLength(1);
    r.pad.clear(true);
    expect(r.pad.drawing.strokes).toHaveLength(0);
  });
  it('continues the clock of a restored draft and drops a line when the page is replaced', () => {
    const draft: Drawing = { v: 1, aspect: 1, ms: 5000, strokes: [{ color: 0, width: 0, t: 0, pts: [1, 1, 0] }] };
    const r = rig(undefined, draft);
    r.wait(9999);
    r.line(10, 10, 300, 10);
    expect(r.pad.drawing.strokes[1].t).toBe(5000);
    r.pad.down(10, 10, r.at(), TOOL);
    r.pad.adopt(emptyDrawing(0.8));
    r.pad.up();
    expect(r.pad.drawing).toEqual(emptyDrawing(0.8));
    expect(r.out).toHaveLength(1);
  });
  it('does not erase a blank page', () => {
    const r = rig();
    expect(r.pad.down(10, 10, r.at(), { ...TOOL, erase: true })).toBe(false);
    r.line(10, 10, 300, 10);
    expect(r.line(10, 10, 300, 10, 10, { ...TOOL, erase: true })).toBe(true);
    expect(r.pad.drawing.strokes[1].erase).toBe(true);
  });
  it('keeps every preset playable and legal', () => {
    for (const { constraints: c } of CONSTRAINT_PRESETS) {
      const r = rig(c);
      const tool = { color: allowedColors(c)[0], width: allowedWidths(c)[0], erase: false };
      for (let i = 0; i < 20; i++) {
        r.line(50, 40 * i, 700, 40 * i + 90, 30, tool);
        r.wait(400);
      }
      expect(r.pad.drawing.strokes.length).toBeGreaterThan(0);
      expect(violations(r.pad.drawing, c)).toEqual([]);
      const last = r.pad.drawing.strokes[r.pad.drawing.strokes.length - 1];
      expect(r.pad.drawing.ms).toBeGreaterThanOrEqual(last.t + strokeDuration(last));
    }
  });
  it('words the counters', () => {
    expect([0, 1, 4].map(COPY.linesLeft)).toEqual(['All lines used', '1 line left', '4 lines left']);
  });
});
