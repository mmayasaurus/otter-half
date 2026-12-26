import { describe, expect, it } from 'vitest';
import { emptyDrawing } from './drawing';
import { fixtureDot, fixtureMinuteDoodle, fixtureSpiral } from './fixtures';
import { flattenStroke } from './geometry';
import { Player } from './player';
import { advancePlayout, Playout } from './playout';
import { buildTimeline, cursorAt, isUntimed, planReplay } from './timeline';
import type { Drawing, Stroke } from './types';

const D: Drawing = {
  v: 1, aspect: 1, ms: 30000,
  strokes: [
    { color: 0, width: 0, t: 500, pts: [0, 0, 0, 90, 0, 100, 180, 0, 5000] },
    { color: 0, width: 0, t: 5700, pts: [0, 90, 0, 90, 90, 300] },
    { color: 0, width: 0, t: 26000, pts: [5, 5, 0] },
  ],
};

describe('timeline', () => {
  it('caps gaps and holds', () => {
    expect(buildTimeline(D)).toEqual({
      total: 2500, strokes: [{ start: 0, dur: 1300 }, { start: 1400, dur: 300 }, { start: 2500, dur: 0 }],
    });
  });
  it('is the recording itself with the caps off', () => {
    expect(buildTimeline(D, Infinity, Infinity)).toEqual({
      total: 25500, strokes: [{ start: 0, dur: 5100 }, { start: 5200, dur: 300 }, { start: 25500, dur: 0 }],
    });
  });
  it('copes with a dot, a blank page and a preview', () => {
    expect(buildTimeline(fixtureDot())).toEqual({ total: 0, strokes: [{ start: 0, dur: 0 }] });
    expect(buildTimeline(emptyDrawing())).toEqual({ total: 0, strokes: [] });
    expect(isUntimed(fixtureDot())).toBe(true);
    expect(isUntimed(D)).toBe(false);
  });
  it('finds every position', () => {
    const plan = planReplay(D);
    expect(cursorAt(plan, 0)).toMatchObject({ done: 0, drawing: 0 });
    expect(cursorAt(plan, 1350)).toEqual({ done: 1, drawing: -1, samples: 0, pen: null });
    expect(cursorAt(plan, 1550).pen?.x).toBeCloseTo(45);
    expect(cursorAt(plan, plan.total)).toMatchObject({ done: 3, drawing: -1 });
    const minute = planReplay(fixtureMinuteDoodle());
    let seen = -1;
    for (let T = 0; T <= minute.total; T += 97) {
      const c = cursorAt(minute, T);
      expect(c.done).toBeGreaterThanOrEqual(seen);
      seen = c.done;
      expect(c.done).toBe(minute.strokes.filter((s) => s.end <= T).length);
      expect(c.drawing).toBe(minute.strokes[c.done]?.start <= T ? c.done : -1);
    }
  });
});

describe('Player', () => {
  const run = (total: number, speed: number, step = 10): number => {
    const p = new Player(total);
    p.play();
    for (let t = step; t < 1e6; t += step) if (p.tick(step, speed)) return t;
    return -1;
  };
  it('ends 700 ms of real time after the drawing at any speed', () => {
    expect(run(3000, 1)).toBe(3700);
    expect(run(3000, 2)).toBe(2200);
    expect(run(3000, 4)).toBe(1450);
    expect(run(3000, 1, 370)).toBe(3700);
    expect(run(0, 1)).toBe(700);
  });
  it('skips to the hold, seeks without ending, and starts over from the end', () => {
    const p = new Player(3000);
    p.play();
    p.tick(500, 1);
    expect(p.at).toBe(200);
    p.skip();
    expect(p.at).toBe(3000);
    expect(p.tick(399, 1)).toBe(false);
    expect(p.tick(1, 1)).toBe(true);
    expect(p.tick(1000, 1)).toBe(false);
    expect(p.remaining(1)).toBe(0);
    p.play();
    expect([p.remaining(1), p.remaining(4)]).toEqual([3700, 1450]);
    expect([p.at, p.playing]).toEqual([0, true]);
    p.seek(1500);
    p.tick(100, 1);
    expect(p.at).toBe(1600);
    p.seek(9999);
    expect([p.at, p.playing, p.tick(1000, 1)]).toEqual([3000, false, false]);
  });
});

describe('Playout', () => {
  function rig() {
    const solid: number[] = [];
    let loose = 0;
    let lifts = 0;
    const out = new Playout({
      settle: (_s, line, from, to) => {
        for (let i = from * 3; i < to * 3; i++) solid.push(line[i]);
      },
      loose: (_s, _l, from, to) => {
        loose = to - from;
      },
      pen: () => undefined,
      lift: () => lifts++,
    });
    return { out, solid, loose: () => loose, lifts: () => lifts };
  }
  it('hurries when behind and jumps when far behind', () => {
    expect(advancePlayout(0, 100, 16)).toBe(16);
    expect(advancePlayout(0, 300, 16)).toBe(32);
    expect(advancePlayout(0, 500, 16)).toBe(500);
    expect(advancePlayout(90, 100, 16)).toBe(100);
  });
  it('paints every sample of a growing line exactly once', () => {
    const r = rig();
    const full = fixtureSpiral().strokes[0];
    for (let n = 5; n <= 400; n += 5) {
      r.out.append({ aspect: 1, strokes: [], active: { ...full, pts: full.pts.slice(0, n * 3) } });
      r.out.advance(16);
      r.out.advance(30);
    }
    r.out.append({ aspect: 1, strokes: [full], active: null });
    while (r.out.advance(16));
    expect(r.solid).toEqual(flattenStroke(full, 1));
    expect(r.loose()).toBe(0);
    expect(r.lifts()).toBe(1);
  });
  it('finishes a line at once when the next begins, and joins one already shown without repeating it', () => {
    const r = rig();
    const a: Stroke = { color: 0, width: 0, t: 0, pts: [0, 0, 0, 60, 0, 200] };
    const b: Stroke = { color: 0, width: 0, t: 900, pts: [0, 90, 0] };
    r.out.append({ aspect: 1, strokes: [], active: a });
    r.out.append({ aspect: 1, strokes: [a], active: b });
    expect(r.solid).toEqual(flattenStroke(a, 1));
    const j = rig();
    const full = fixtureSpiral().strokes[0];
    j.out.shown({ aspect: 1, strokes: [a], active: { ...full, pts: full.pts.slice(0, 300) } });
    // The end of the line still bends, so it is not on the page for good: a corner drawn next leaves no spur.
    const line = flattenStroke(full, 1);
    expect(j.solid).toEqual(line.slice(0, j.solid.length));
    expect(j.loose()).toBeGreaterThan(0);
    j.out.append({ aspect: 1, strokes: [a, full], active: null });
    j.out.finish();
    expect(j.solid).toEqual(line);
    expect(j.loose()).toBe(0);
  });
});
