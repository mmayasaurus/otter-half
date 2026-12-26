import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { comingCurrents, currentsFor, describeCurrents, turnBands } from './currents';
import { bounce, newPaddle, paddleSpeed, stepPaddle, stepPearl, touches, trace } from './pearl';
import { COURT, HZ, PADDLE_WIDTH, STRENGTHS, speed } from './tuning';
import type { Band, Pearl } from './types';

const straight = (v: number, spin = 0): Pearl => ({ x: 180, y: 540, vx: 0, vy: -v, v, spin });

describe('returning', () => {
  it('sends the pearl out by where it met the paws, at the speed of that return', () => {
    for (const [o, slope] of [[-1, -1.1], [-0.5, -0.55], [0, 0], [0.5, 0.55], [1, 1.1]]) {
      for (const n of [0, 7, 20, 60]) {
        const p = bounce(180, 0, o, 0, speed(n, false));
        expect(p.vx / Math.abs(p.vy)).toBeCloseTo(slope, 9);
        expect(Math.sqrt(p.vx * p.vx + p.vy * p.vy)).toBeCloseTo(speed(n, false), 3);
        expect(p.vy).toBeLessThan(0);
      }
    }
    expect(bounce(180, 1, 0, 0, 400).vy).toBeGreaterThan(0);
  });

  it('touches up to six units past the paddle and not a hair more', () => {
    for (const w of Object.values(PADDLE_WIDTH)) {
      expect(touches(180 + w / 2 + 6, 180, w)).toBe(true);
      expect(touches(180 - w / 2 - 6.01, 180, w)).toBe(false);
    }
  });

  it('puts on spin by how fast the paddle moved', () => {
    expect(bounce(180, 0, 0, 600, 400).spin).toBeCloseTo(0.001, 9);
    expect(bounce(180, 0, 0, -9000, 400).spin).toBeCloseTo(-0.001, 9);
    const p = newPaddle(76);
    for (let i = 0; i < 5; i++) stepPaddle(p, { dx: 10 });
    expect(paddleSpeed(p)).toBeCloseTo(600, 6);
  });
});

describe('speed', () => {
  it('climbs by the table', () => {
    expect([0, 20, 50, 80].map((n) => speed(n, false))).toEqual([320, 640, 820, 820]);
    expect([0, 50, 90].map((n) => speed(n, true))).toEqual([240, 640, 640]);
  });
});

describe('currents', () => {
  const single = (a: number): Band[] => [{ cy: 300, h: 100, a }];
  it('bend a straight shot by the reference amounts at any speed', () => {
    const crossed: Band[] = [{ cy: 220, h: 80, a: 0.0062 }, { cy: 380, h: 80, a: -0.0062 }];
    for (const v of [300, 580, 800]) {
      const bend = (bands: Band[], spin = 0): number => Math.abs(trace(straight(v, spin), bands).x - 180);
      expect(Math.abs(bend(single(0.0035)) - 58)).toBeLessThanOrEqual(4);
      expect(Math.abs(bend(single(0.0062)) - 106)).toBeLessThanOrEqual(4);
      expect(Math.abs(bend(crossed) - 54)).toBeLessThanOrEqual(4);
      expect(Math.abs(bend([], 0.001) - 73)).toBeLessThanOrEqual(4);
    }
  });

  it('are the same for the same seed, and open gently', () => {
    for (let seed = 1; seed <= 200; seed++) {
      expect(currentsFor(seed, 4, 1)).toEqual(currentsFor(seed, 4, 1));
      const opening = currentsFor(seed, 1, 0);
      expect(opening).toHaveLength(1);
      expect(Math.abs(opening[0].a)).toBe(STRENGTHS[0]);
    }
  });

  it('come in the promised mix', () => {
    const count = { single: 0, together: 0, crossed: 0 };
    for (let seed = 0; seed < 4000; seed++) count[describeCurrents(currentsFor(seed, 2, 0)).shape] += 1;
    expect(count.single / 4000).toBeCloseTo(0.55, 1);
    expect(count.together / 4000).toBeCloseTo(0.225, 1);
    expect(count.crossed / 4000).toBeCloseTo(0.225, 1);
  });

  it('are pinned for rules version 1', () => {
    expect([1, 2026, 987654321].map((seed) => [[1, 0], [2, 0], [2, 1], [5, 3]].map(([r, s]) => currentsFor(seed, r, s).map((b) => `${b.cy}:${b.a}`).join(' ')))).toMatchInlineSnapshot(`
      [
        [
          "300:0.0035",
          "300:0.0035",
          "220:-0.0035 380:-0.0035",
          "220:-0.0035 380:-0.0035",
        ],
        [
          "300:0.0035",
          "300:-0.005",
          "220:-0.0062 380:-0.0062",
          "220:-0.0035 380:-0.0035",
        ],
        [
          "300:-0.0035",
          "300:-0.0062",
          "300:0.0062",
          "220:-0.005 380:-0.005",
        ],
      ]
    `);
  });

  it('are announced from the eighth return of each ten', () => {
    expect(comingCurrents(5, 2, 7)).toBeNull();
    expect(comingCurrents(5, 2, 8)).toEqual(currentsFor(5, 2, 1));
    expect(comingCurrents(5, 2, 19)).toEqual(currentsFor(5, 2, 2));
    expect(comingCurrents(5, 2, 20)).toBeNull();
  });
});

describe('fairness', () => {
  it('a leg and its half-turn run alike for 200 seeds', () => {
    for (let seed = 0; seed < 200; seed++) {
      const dice = rng(seed);
      const bands = currentsFor(seed, 2, dice.int(0, 3));
      const p = bounce(dice.range(12, 348), 0, dice.range(-1, 1), dice.range(-900, 900), dice.range(300, 820));
      const a = trace(p, bands);
      const b = trace({ x: 360 - p.x, y: 600 - p.y, vx: -p.vx, vy: -p.vy, v: p.v, spin: -p.spin }, turnBands(bands));
      expect(a.xs.length).toBe(b.xs.length);
      let worst = 0;
      for (let i = 0; i < a.xs.length; i++) worst = Math.max(worst, Math.abs(360 - b.xs[i] - a.xs[i]), Math.abs(600 - b.ys[i] - a.ys[i]));
      expect(worst).toBeLessThan(0.001);
    }
  });
});

describe('no tunnelling, no stall', () => {
  it('10,000 random legs all cross in under four seconds, inside the walls', () => {
    let slowest = 0;
    let out = 0;
    for (let seed = 0; seed < 10_000; seed++) {
      const dice = rng(seed);
      const seat = dice.chance(0.5) ? 0 : 1;
      const p = bounce(dice.range(10, 350), seat, dice.range(-1, 1), dice.range(-900, 900), dice.range(240, 820));
      const path = trace(p, currentsFor(seed, 2, 0), 0);
      expect(path.face).toBeGreaterThan(0);
      slowest = Math.max(slowest, path.face);
      for (const x of path.xs) if (x < COURT.left - 1e-9 || x > COURT.right + 1e-9) out += 1;
    }
    expect(slowest).toBeLessThan(4 * HZ);
    expect(out).toBe(0);
  }, 60_000);

  it('keeps its speed exactly', () => {
    const p = bounce(100, 0, 0.8, 500, 700);
    for (let i = 0; i < 60; i++) stepPearl(p, currentsFor(9, 3, 0));
    expect(Math.sqrt(p.vx * p.vx + p.vy * p.vy)).toBeCloseTo(700, 6);
  });
});
