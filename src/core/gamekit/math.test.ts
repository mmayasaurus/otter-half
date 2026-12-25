import { describe, expect, it, vi } from 'vitest';
import {
  approach, circleRectOverlap, circlesOverlap, clamp, damp, dist, ease, invLerp, lerp, pointInRect, rectsOverlap,
  remap, resolveEase, tween, wrap, type EaseName,
} from './math';
import { createTweens } from './tweens';
import { createTimers } from './timers';
import { computeFit, fitToCss, fitToLogical, pickDpr, MAX_CANVAS_AREA } from './surface';
import { createParticles } from './particles';

describe('maths', () => {
  it('lerp, clamp, wrap, approach and friends', () => {
    expect([lerp(10, 20, 0), lerp(10, 20, 1), lerp(10, 20, 0.25), lerp(0, 1, 2)]).toEqual([10, 20, 12.5, 2]);
    expect([invLerp(10, 20, 15), invLerp(3, 3, 9), remap(5, 0, 10, 100, 200)]).toEqual([0.5, 0, 150]);
    expect([clamp(5, 0, 3), clamp(-5, 0, 3), clamp(2, 0, 3), clamp(NaN, 1, 3)]).toEqual([3, 0, 2, 1]);
    expect([wrap(370, 0, 360), wrap(-1, 4), wrap(4, 4), wrap(-10, -5, 5), wrap(3, 0)]).toEqual([10, 3, 0, 0, 0]);
    expect([approach(0, 10, 3), approach(9, 10, 3), approach(0, -10, 3)]).toEqual([3, 10, -3]);
    expect(damp(0, 10, 8, 1)).toBeCloseTo(10, 1);
    expect(damp(damp(0, 10, 8, 0.1), 10, 8, 0.1)).toBeCloseTo(damp(0, 10, 8, 0.2), 9); // frame-rate independent
    expect(dist(0, 0, 3, 4)).toBe(5);
  });

  it('collision tests', () => {
    const r = { x: 0, y: 0, w: 10, h: 10 };
    expect([pointInRect(0, 0, r), pointInRect(10, 5, r), pointInRect(5, 9.9, r)]).toEqual([true, false, true]);
    expect([rectsOverlap(r, { x: 9, y: 9, w: 5, h: 5 }), rectsOverlap(r, { x: 10, y: 0, w: 5, h: 5 })]).toEqual([true, false]);
    expect([circlesOverlap(0, 0, 5, 9, 0, 5), circlesOverlap(0, 0, 5, 10, 0, 5)]).toEqual([true, false]);
    expect([circleRectOverlap(13, 5, 4, r), circleRectOverlap(13, 13, 4, r)]).toEqual([true, false]);
  });
});

describe('easing', () => {
  const names = Object.keys(ease) as EaseName[];
  const overshoot = new Set<EaseName>(['inBack', 'outBack', 'inOutBack', 'outElastic']);

  it.each(names)('%s starts at 0, ends at 1 and stays in bounds', (name) => {
    const f = ease[name];
    expect(f(0)).toBeCloseTo(0, 12);
    expect(f(1)).toBeCloseTo(1, 12);
    const [lo, hi] = overshoot.has(name) ? [-0.4, 1.4] : [-1e-9, 1 + 1e-9];
    const values = Array.from({ length: 1001 }, (_, i) => f(i / 1000));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(lo);
    expect(Math.max(...values)).toBeLessThanOrEqual(hi);
    const steps = values.slice(1).map((v, i) => Math.abs(v - values[i]!));
    expect(Math.max(...steps)).toBeLessThan(0.03); // no jumps
  });

  it('in and out curves mirror each other', () => {
    for (const k of ['Quad', 'Cubic', 'Quart', 'Sine', 'Expo', 'Back', 'Bounce'] as const) {
      for (const t of [0.1, 0.35, 0.8]) expect(ease[`in${k}`](t)).toBeCloseTo(1 - ease[`out${k}`](1 - t), 9);
    }
  });

  it('tween clamps progress and resolves names and functions', () => {
    expect([tween(10, 20, -1), tween(10, 20, 2), tween(0, 10, 0.5, 'linear'), tween(0, 10, 0.5, (t) => t * t)]).toEqual([10, 20, 5, 2.5]);
    expect(resolveEase(undefined)).toBe(ease.outCubic);
  });
});

describe('createTweens', () => {
  it('animates object properties and finishes exactly on target', () => {
    const tweens = createTweens();
    const o = { x: 0, y: 5 };
    const done = vi.fn();
    const h = tweens.to(o, { x: 10 }, 1, { ease: 'linear', onDone: done });
    tweens.update(0.25);
    expect(o).toEqual({ x: 2.5, y: 5 });
    expect(h.active).toBe(true);
    tweens.update(5);
    expect(o.x).toBe(10);
    expect(done).toHaveBeenCalledTimes(1);
    expect([h.active, tweens.active]).toEqual([false, 0]);
  });

  it('a newer tween on the same property wins; others keep running', () => {
    const tweens = createTweens();
    const o = { x: 0, y: 0 };
    tweens.to(o, { x: 100, y: 100 }, 1, { ease: 'linear' });
    tweens.update(0.5);
    tweens.to(o, { x: 0 }, 0.5, { ease: 'linear' });
    tweens.update(0.25);
    expect(o).toEqual({ x: 25, y: 75 });
  });

  it('delay, repeat, yoyo, cancel, finish and stale handles', () => {
    const tweens = createTweens();
    const seen: number[] = [];
    tweens.add(0, 1, 1, { ease: 'linear', delay: 1, repeat: 1, yoyo: true, onUpdate: (v) => seen.push(v) });
    for (let i = 0; i < 6; i++) tweens.update(0.5);
    expect(seen).toEqual([0, 0.5, 1, 0.5, 0]);
    const done = vi.fn();
    const a = tweens.add(0, 1, 1, { onDone: done });
    a.cancel();
    a.cancel();
    expect(tweens.active).toBe(0);
    const values: number[] = [];
    const b = tweens.add(0, 8, 1, { onUpdate: (v) => values.push(v), onDone: done });
    a.cancel(); // reuses the same slot: a stale handle must not touch the new tween
    expect(b.active).toBe(true);
    b.finish();
    expect(values).toEqual([8]);
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('createTimers', () => {
  it('fires in due order, catches up, repeats and cancels', () => {
    const t = createTimers();
    const log: string[] = [];
    t.after(0.3, () => log.push('late'));
    t.after(0.1, () => {
      log.push('early');
      t.after(0.05, () => log.push(`chained@${t.time.toFixed(2)}`));
    });
    const id = t.every(0.2, (n) => log.push(`tick${n}`), 2);
    t.update(1);
    expect(log).toEqual(['early', 'chained@0.15', 'tick1', 'late', 'tick2']);
    expect(t.pending).toBe(0);
    t.cancel(id);
    const never = t.after(0.1, () => log.push('never'));
    t.cancel(never);
    t.update(1);
    expect(log).toHaveLength(5);
    t.every(1, () => undefined);
    t.reset();
    expect([t.time, t.pending]).toEqual([0, 0]);
  });

  it('a timer can cancel itself and others while running', () => {
    const t = createTimers();
    let runs = 0;
    const id = t.every(0.1, () => {
      if (++runs === 3) t.cancel(id);
    });
    t.update(2);
    expect(runs).toBe(3);
  });
});

describe('computeFit', () => {
  it.each([
    ['contain', { scaleX: 1, offsetX: 0, offsetY: 60, width: 360, height: 640 }],
    ['cover', { scaleX: 760 / 640, offsetY: 0, width: 360, height: 640 }],
    ['width', { scaleX: 1, offsetX: 0, offsetY: 0, width: 360, height: 760 }],
    ['height', { scaleX: 760 / 640, offsetX: 0, offsetY: 0, height: 640 }],
    ['none', { scaleX: 1, width: 360, height: 760 }],
    ['stretch', { scaleX: 1, scaleY: 760 / 640, offsetX: 0, offsetY: 0 }],
  ] as const)('%s', (mode, expected) => {
    const fit = computeFit(360, 760, 360, 640, mode);
    for (const [key, value] of Object.entries(expected)) expect(fit[key as 'width'], key).toBeCloseTo(value, 9);
    for (const [x, y] of [[0, 0], [100, 250], [-20, 700]] as const) {
      const css = fitToCss(fit, x, y);
      const back = fitToLogical(fit, css.x, css.y);
      expect(back.x).toBeCloseTo(x, 9);
      expect(back.y).toBeCloseTo(y, 9);
    }
    const corner = fitToLogical(fit, 0, 0);
    expect(fit.view.x).toBeCloseTo(corner.x, 9);
    expect(fit.view.y).toBeCloseTo(corner.y, 9);
  });

  it('caps the pixel density by option and by the iOS canvas limit', () => {
    expect(pickDpr(390, 800, 3, 2)).toBe(2);
    expect(pickDpr(390, 800, 1.5, 2)).toBe(1.5);
    const big = pickDpr(4000, 4000, 3, 3);
    expect(4000 * 4000 * big * big).toBeLessThanOrEqual(MAX_CANVAS_AREA * 1.0001);
  });
});

describe('createParticles', () => {
  it('respects the pool, expires particles and scales with quality', () => {
    const p = createParticles({ max: 20, seed: 1 });
    expect(p.emit({ x: 0, y: 0, count: 15, life: 1 })).toBe(15);
    expect(p.emit({ x: 0, y: 0, count: 15, life: 2 })).toBe(5);
    p.update(0.5);
    expect(p.count).toBe(20);
    p.update(0.6);
    expect(p.count).toBe(5);
    p.clear();
    p.quality = 0.5;
    expect(p.emit({ x: 0, y: 0, count: 10 })).toBe(5);
    p.quality = 0;
    expect(p.emit({ x: 0, y: 0, count: 10 })).toBe(0);
  });
});
