// Hold to wind in, let go to ease off. One mutable state per fish; a step makes nothing new.
import { rollInt } from '@/kits/rpg-engine';
import type { Fight, Pattern } from '../model';
import { BAND, REEL, RELAXED, STEP } from './tuning';

export interface ReelSpec {
  seed: string; castId: string; pattern: Pattern; fight: Fight; relaxed?: boolean;
  /** The arranged first catch: the line never counts as slack. */
  safe?: boolean;
  /** Seconds the band stands still at the start. */
  frozen?: number;
}
export interface Reel {
  readonly seed: string; readonly key: string; readonly pattern: Pattern; readonly relaxed: boolean; readonly safe: boolean; readonly frozen: number;
  /** Half the width of the band, and the seconds inside it that land the fish. */
  readonly W: number; readonly land: number;
  /** Tension and its speed; the middle of the band; progress. */
  T: number; v: number; B: number; P: number;
  strain: number; slack: number; t: number;
  /** The pattern's own memory: what it is doing, until when or where to, and how often it has rolled. */
  move: number; timer: number; goal: number; rolls: number;
}
export type ReelEvent = '' | 'ease' | 'landed' | 'slipped';

const clamp = (n: number, lo: number, hi: number): number => (n < lo ? lo : n > hi ? hi : n);

export function createReel(s: ReelSpec): Reel {
  const relaxed = Boolean(s.relaxed);
  return {
    seed: s.seed, key: `fishing.${s.castId}.m`, pattern: s.pattern, relaxed, safe: Boolean(s.safe), frozen: s.frozen ?? 0,
    W: REEL.W[s.fight]! * (relaxed ? RELAXED.W : 1), land: REEL.land[s.fight]!,
    T: REEL.start, v: 0, B: REEL.start, P: 0, strain: 0, slack: 0, t: 0,
    move: 0, timer: 1, goal: REEL.start, rolls: 0,
  };
}

const rand = (r: Reel, n: number): number => rollInt(r.seed, r.key + r.rolls++, n);

/** Moves `B` toward `to`; true when it is there. */
function glide(r: Reel, to: number, by: number): boolean {
  const left = to - r.B;
  if (Math.abs(left) <= by) { r.B = to; return true; }
  r.B += left > 0 ? by : -by;
  return false;
}

function moveBand(r: Reel, dt: number): void {
  // slower steps and longer rests are the same thing: this fish's clock runs slower
  const d = r.relaxed ? dt * RELAXED.speed : dt;
  switch (r.pattern) {
    case 'drifter': {
      const p = BAND.drifter;
      if (glide(r, r.move === 0 ? p.high : p.low, p.speed * d)) r.move = 1 - r.move;
      return;
    }
    case 'darter': {
      const p = BAND.darter;
      r.timer -= d;
      if (r.timer <= 0) {
        r.timer += p.every + rand(r, p.more) / 1000;
        const size = p.jump + rand(r, p.spread);
        const up = rand(r, 2) === 1;
        const fits = (to: number): boolean => to >= p.low && to <= p.high;
        const to = r.goal + (up ? size : -size);
        r.goal = clamp(fits(to) ? to : r.goal - (up ? size : -size), p.low, p.high);
      }
      glide(r, r.goal, p.speed * d);
      return;
    }
    case 'sulker': {
      const p = BAND.sulker;
      if (r.move === 0) {
        r.timer -= d;
        if (r.timer <= 0) { r.move = 1; r.goal = Math.max(p.floor, r.B - p.drop); }
      } else if (r.move === 1) {
        if (glide(r, r.goal, p.down * d)) r.move = 2;
      } else if (glide(r, p.top, p.up * d)) {
        r.move = 0;
        r.timer = p.rest + rand(r, p.more) / 1000;
      }
      return;
    }
    default: {
      const p = BAND.diver;
      if (glide(r, r.move === 0 ? p.low : p.high, (r.move === 0 ? p.down : p.up) * d)) r.move = 1 - r.move;
    }
  }
}

export function stepReel(r: Reel, held: boolean, dt: number = STEP): ReelEvent {
  let event: ReelEvent = '';
  r.t += dt;
  if (r.t > r.frozen) moveBand(r, dt);

  r.v += clamp((held ? REEL.wind : REEL.ease) - r.v, -REEL.accel * dt, REEL.accel * dt);
  r.T += r.v * dt;
  if (r.T < 0 || r.T > 100) { r.T = clamp(r.T, 0, 100); r.v = 0; }

  const gain = (100 / r.land) * dt;
  if (Math.abs(r.T - r.B) <= r.W) {
    r.P += gain;
    r.strain = Math.max(0, r.strain - REEL.recover * dt);
    r.slack = Math.max(0, r.slack - REEL.recover * dt);
  } else if (r.relaxed) {
    r.P += gain * RELAXED.outside;
  } else if (r.t > REEL.grace) {
    if (r.T > r.B) {
      r.strain += dt;
      r.slack = Math.max(0, r.slack - REEL.recover * dt);
      if (r.strain >= REEL.limit) {
        r.P = Math.max(0, r.P - REEL.easeCost);
        r.strain = 0; r.T = r.B; r.v = 0;
        event = 'ease';
      }
    } else {
      if (!r.safe) r.slack += dt;
      r.strain = Math.max(0, r.strain - REEL.recover * dt);
      if (r.slack >= REEL.limit) event = 'slipped';
    }
  }
  if (r.P >= 100) { r.P = 100; return 'landed'; }
  return event;
}

/** Where the needle is: -1 below the band, 1 above it, 0 inside. */
export const needle = (r: Reel): -1 | 0 | 1 => (r.T - r.B > r.W ? 1 : r.B - r.T > r.W ? -1 : 0);
