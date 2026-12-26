// The pearl's flight (spec 4.3, 4.4). Only + - * / and sqrt, so two phones step the identical path.
import { COURT, HZ, PADDLE, PEARL, PADDLE_WIDTH } from './tuning';
import type { Band, Paddle, Pearl, Seat, SeatInput } from './types';

export const clampTo = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Point a pearl along a slope (sideways units per unit up or down the court) at its own speed. */
export function aim(pearl: Pearl, slope: number, down: boolean): void {
  const m = clampTo(slope, -PEARL.maxSlope, PEARL.maxSlope);
  const k = 1 / Math.sqrt(1 + m * m);
  pearl.vx = pearl.v * m * k;
  pearl.vy = (down ? 1 : -1) * pearl.v * k;
}

/** One step. `reads` scales the currents (Pebble does not always notice them). Returns the wall it touched. */
export function stepPearl(p: Pearl, bands: readonly Band[], reads = 1): 'left' | 'right' | null {
  const v2 = p.v * p.v;
  let ax = p.spin * v2;
  for (const band of bands) {
    const u = (p.y - band.cy) / (band.h / 2);
    if (u > -1 && u < 1) ax += band.a * reads * v2 * (1 - u * u);
  }
  p.vx += ax / HZ;
  p.spin *= 1 - (PEARL.spinFade * p.v) / HZ;
  aim(p, p.vx / Math.abs(p.vy), p.vy > 0);
  p.x += p.vx / HZ;
  p.y += p.vy / HZ;
  if (p.x < COURT.left) {
    p.x = 2 * COURT.left - p.x;
    p.vx = -p.vx;
    p.spin *= PEARL.wallSpin;
    return 'left';
  }
  if (p.x > COURT.right) {
    p.x = 2 * COURT.right - p.x;
    p.vx = -p.vx;
    p.spin *= PEARL.wallSpin;
    return 'right';
  }
  return null;
}

export const reach = (width: number): number => width / 2 + PADDLE.grace;
export const touches = (x: number, paddleX: number, width: number): boolean => Math.abs(x - paddleX) <= reach(width);
/** -1 at the paddle's left end, 0 in the middle, 1 at its right end. */
export const offsetOn = (x: number, paddleX: number, width: number): number => clampTo((x - paddleX) / reach(width), -1, 1);

/** Send a pearl back from `seat`'s face line. `o` is where it met the paddle, `pv` how fast the paddle moved. */
export function bounce(x: number, seat: Seat, o: number, pv: number, v: number): Pearl {
  const pearl: Pearl = { x, y: COURT.face[seat], vx: 0, vy: 0, v, spin: clampTo(pv / PEARL.spinAt, -1, 1) * PEARL.spin };
  aim(pearl, PEARL.edgeSlope * o, seat === 1);
  return pearl;
}

export const crossed = (y: number, seat: Seat): boolean => (seat === 0 ? y >= COURT.face[0] : y <= COURT.face[1]);

/** Where between the previous and the current step the pearl met the face line. */
export function crossingAt(before: { x: number; y: number }, now: { x: number; y: number }, seat: Seat): { x: number; f: number } {
  const span = now.y - before.y;
  const f = span === 0 ? 1 : clampTo((COURT.face[seat] - before.y) / span, 0, 1);
  return { x: before.x + (now.x - before.x) * f, f };
}

// ---------------------------------------------------------------- paddles

export const newPaddle = (width: number = PADDLE_WIDTH.rolling): Paddle =>
  ({ x: COURT.w / 2, targetX: COURT.w / 2, width, vel: [0, 0, 0, 0, 0] });

const inCourt = (x: number, width: number): number => clampTo(x, width / 2, COURT.w - width / 2);

export function stepPaddle(p: Paddle, input: SeatInput): void {
  let top: number = PADDLE.speed;
  if (input.to !== undefined) {
    p.targetX = input.to;
    top = Math.min(top, input.top ?? top);
  } else if (input.dir) {
    p.targetX = p.x + (input.dir * PADDLE.keySpeed) / HZ;
  }
  if (input.dx) p.targetX += input.dx;
  p.targetX = inCourt(p.targetX, p.width);
  const before = p.x;
  p.x += clampTo(p.targetX - p.x, -top / HZ, top / HZ);
  p.vel.push((p.x - before) * HZ);
  if (p.vel.length > PADDLE.velSteps) p.vel.shift();
}

export function paddleSpeed(p: Paddle): number {
  let sum = 0;
  for (const v of p.vel) sum += v;
  return sum / PADDLE.velSteps;
}

// ---------------------------------------------------------------- a whole leg at once

export interface Path {
  /** Position after each step; index 0 is the start. Runs on past the face line while the pearl drifts out. */
  xs: Float64Array;
  ys: Float64Array;
  /** Steps (with a fraction) until the midline and until the face line. A serve starts at the midline: 0. */
  mid: number;
  face: number;
  /** x at the face line. */
  x: number;
  /** Steps at which a wall was touched. */
  walls: number[];
}

/** Far more than the slowest leg needs: every leg crosses in under four seconds. */
const MAX_LEG_STEPS = 6 * HZ;

/** Step a pearl from where it is to the face line it is heading for, and through the drift past it. */
export function trace(start: Pearl, bands: readonly Band[], extra: number = PEARL.lateSteps + PEARL.pastSteps): Path {
  const p = { ...start };
  const to: Seat = start.vy > 0 ? 0 : 1;
  const xs = [p.x];
  const ys = [p.y];
  const walls: number[] = [];
  let mid = (start.y - COURT.mid) * (to === 0 ? 1 : -1) >= 0 ? 0 : -1;
  let face = -1;
  let x = p.x;
  for (let i = 1; i <= MAX_LEG_STEPS && (face < 0 || i <= face + extra); i++) {
    const before = { x: p.x, y: p.y };
    if (stepPearl(p, bands)) walls.push(i);
    xs.push(p.x);
    ys.push(p.y);
    if (mid < 0 && (to === 0 ? p.y >= COURT.mid : p.y <= COURT.mid)) mid = i - 1 + (COURT.mid - before.y) / (p.y - before.y);
    if (face < 0 && crossed(p.y, to)) {
      const at = crossingAt(before, p, to);
      face = i - 1 + at.f;
      x = at.x;
    }
  }
  return { xs: Float64Array.from(xs), ys: Float64Array.from(ys), mid: Math.max(0, mid), face, x, walls };
}

/** The position `t` steps into a path, between two steps when `t` has a fraction. */
export function along(path: Path, t: number): { x: number; y: number } {
  const last = path.xs.length - 1;
  const at = clampTo(t, 0, last);
  const i = Math.min(last - 1, Math.floor(at));
  const f = at - i;
  return { x: path.xs[i] + (path.xs[i + 1] - path.xs[i]) * f, y: path.ys[i] + (path.ys[i + 1] - path.ys[i]) * f };
}
