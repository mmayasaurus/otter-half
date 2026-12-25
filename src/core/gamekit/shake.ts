// Camera shake for canvas games: add "trauma" when something hits, read a decaying offset each
// frame and translate the context by it. Purely visual — keep it out of game rules.

import { prefersReducedMotion } from '@/core/fx';

export interface ScreenShake {
  /** Add impact, 0..1 (0.3 = a bump, 0.6 = a crash). Accumulates up to 1. */
  add(amount: number): void;
  /** Advance by `dt` seconds (call once per frame or update). */
  update(dt: number): void;
  /** Current offset in logical units — `ctx.translate(shake.x, shake.y)` before drawing the world. */
  readonly x: number;
  readonly y: number;
  /** Current rotation in radians (small), for extra crunch. */
  readonly angle: number;
  /** Remaining trauma, 0..1. */
  readonly trauma: number;
  /** Stop immediately. */
  reset(): void;
}

export interface ScreenShakeOptions {
  /** Largest offset in logical units at full trauma. Default 10. */
  maxOffset?: number;
  /** Largest rotation in radians at full trauma. Default 0.03. */
  maxAngle?: number;
  /** Trauma lost per second. Default 1.6. */
  decay?: number;
}

/**
 * With reduced motion the shake stays at zero (the hit should still be signalled another way:
 * a flash, a sound, a colour change).
 */
export function createShake(options: ScreenShakeOptions = {}): ScreenShake {
  const maxOffset = options.maxOffset ?? 10;
  const maxAngle = options.maxAngle ?? 0.03;
  const decay = options.decay ?? 1.6;
  let trauma = 0;
  let t = 0;
  let x = 0;
  let y = 0;
  let angle = 0;
  return {
    add(amount) {
      if (prefersReducedMotion()) return;
      trauma = Math.min(1, trauma + Math.max(0, amount));
    },
    update(dt) {
      if (trauma <= 0) {
        x = y = angle = 0;
        return;
      }
      t += dt;
      trauma = Math.max(0, trauma - decay * dt);
      // Squared trauma feels right: small hits barely move, big ones kick. Smooth pseudo-noise
      // from incommensurate sines avoids the jitter of fresh random numbers every frame.
      const power = trauma * trauma;
      x = maxOffset * power * (Math.sin(t * 61.7) * 0.6 + Math.sin(t * 37.3 + 1.3) * 0.4);
      y = maxOffset * power * (Math.sin(t * 53.1 + 2.1) * 0.6 + Math.sin(t * 29.9 + 0.7) * 0.4);
      angle = maxAngle * power * Math.sin(t * 43.7 + 4.2);
    },
    get x() {
      return x;
    },
    get y() {
      return y;
    },
    get angle() {
      return angle;
    },
    get trauma() {
      return trauma;
    },
    reset() {
      trauma = 0;
      x = y = angle = 0;
    },
  };
}
