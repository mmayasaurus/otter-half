// Tide Catch — the rules of the example game: shells drift down, move the basket under them, dodge
// urchins, three slips end the run. Pure and seeded: no DOM, no clock, no Math.random.

import { approach, clamp, rng, type Rng, type Seed } from '@/core/gamekit';

export const W = 360;
export const H = 560;
export const BASKET_Y = H - 56;
export const BASKET_HALF = 38;

export interface Drop {
  id: number;
  kind: 'shell' | 'pearl' | 'urchin';
  x: number;
  y: number;
  prevY: number; // position before the last step, for interpolated drawing
  speed: number;
}

export type CatchEvent =
  | { type: 'catch'; kind: 'shell' | 'pearl'; x: number; points: number; chain: number }
  | { type: 'ouch'; x: number }
  | { type: 'miss'; x: number };

export interface CatchState {
  random: Rng;
  time: number;
  nextDrop: number;
  nextId: number;
  basketX: number;
  prevBasketX: number;
  drops: Drop[];
  score: number;
  chain: number;
  bestChain: number;
  lives: number;
  over: boolean;
  /** What happened during the last step; the view turns these into sound and sparkles. */
  events: CatchEvent[];
}

export function createCatch(seed: Seed): CatchState {
  return {
    random: rng(seed).fork('drops'),
    time: 0,
    nextDrop: 0.6,
    nextId: 1,
    basketX: W / 2,
    prevBasketX: W / 2,
    drops: [],
    score: 0,
    chain: 0,
    bestChain: 0,
    lives: 3,
    over: false,
    events: [],
  };
}

/** Advance by one fixed step. `targetX` is where the player wants the basket. */
export function stepCatch(s: CatchState, targetX: number, dt: number): void {
  s.events.length = 0;
  if (s.over) return;
  s.time += dt;
  s.prevBasketX = s.basketX;
  s.basketX = approach(s.basketX, clamp(targetX, BASKET_HALF, W - BASKET_HALF), 900 * dt);

  if (s.time >= s.nextDrop) {
    const kind = s.random.weighted([['shell', 70], ['urchin', 22], ['pearl', 8]] as const);
    s.drops.push({
      id: s.nextId++,
      kind,
      x: s.random.int(24, W - 24),
      y: -20,
      prevY: -20,
      speed: s.random.int(120, 170) + Math.min(160, s.time * 3),
    });
    s.nextDrop = s.time + Math.max(0.32, 0.95 - s.time * 0.01);
  }

  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i]!;
    d.prevY = d.y;
    d.y += d.speed * dt;
    const reached = d.prevY < BASKET_Y && d.y >= BASKET_Y;
    if (reached && Math.abs(d.x - s.basketX) < BASKET_HALF + 8) {
      s.drops.splice(i, 1);
      if (d.kind === 'urchin') {
        s.chain = 0;
        s.lives--;
        s.events.push({ type: 'ouch', x: d.x });
      } else {
        s.chain++;
        s.bestChain = Math.max(s.bestChain, s.chain);
        const points = (d.kind === 'pearl' ? 50 : 10) + Math.min(s.chain - 1, 10) * 2;
        s.score += points;
        s.events.push({ type: 'catch', kind: d.kind, x: d.x, points, chain: s.chain });
      }
    } else if (d.y > H + 20) {
      s.drops.splice(i, 1);
      if (d.kind !== 'urchin') {
        s.chain = 0;
        s.events.push({ type: 'miss', x: d.x });
      }
    }
  }
  if (s.lives <= 0) s.over = true;
}
