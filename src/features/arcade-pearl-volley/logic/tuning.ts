// Every number that shapes play (spec section 4). Changing one that affects play bumps RULES_VERSION.
import type { ComfortLevel } from '@/kits/arcade-kit';

export const RULES_VERSION = 1;

/** Fixed steps per second of play. */
export const HZ = 60;
export const STEP_MS = 1000 / HZ;
export const steps = (ms: number): number => Math.round((ms * HZ) / 1000);

export const COURT = {
  w: 360,
  h: 600,
  mid: 300,
  /** The paddle face of seat 0 (bottom) and seat 1 (top). */
  face: [540, 60] as readonly [number, number],
  /** Where the pearl's centre meets the side walls. */
  left: 10,
  right: 350,
  pearl: 10,
  /** The otter is drawn this far behind its face line. */
  otterBehind: 16,
} as const;

export const PADDLE_WIDTH: Readonly<Record<ComfortLevel, number>> = { calm: 96, rolling: 76, choppy: 60 };
export const PADDLE = {
  /** Finger travel to otter travel. */
  drag: 1.25,
  /** Units per second. */
  speed: 900,
  keySpeed: 520,
  /** Extra reach on each side of the paddle. */
  grace: 6,
  /** The paddle speed used for spin is the mean of this many steps. */
  velSteps: 5,
} as const;

export const PEARL = {
  /** Exit slope at the very edge of the paddle. */
  edgeSlope: 1.1,
  maxSlope: 1.5,
  spin: 0.001,
  /** Paddle speed that gives full spin. */
  spinAt: 600,
  spinFade: 0.0036,
  wallSpin: -0.5,
  /** The pearl can still be caught this many steps after crossing the face. */
  lateSteps: 3,
  /** Then it drifts out for this long. */
  pastSteps: steps(500),
} as const;

/** Returns after which the currents change. */
export const TIDE_EVERY = 10;
/** Return (of each ten) from which the coming currents are shown in outline. */
export const TIDE_PREVIEW = 8;
export const STRENGTHS = [0.0035, 0.005, 0.0062] as const;
export const BANDS = {
  twinChance: 0.45,
  togetherChance: 0.5,
  single: [{ cy: 300, h: 100 }],
  twin: [{ cy: 220, h: 80 }, { cy: 380, h: 80 }],
} as const;

export const SERVE = {
  slopes: [-0.35, -0.2, 0.2, 0.35],
  waitMs: 1400,
  /** Keep it up, and "Dip again". */
  rallyMs: 900,
  /** After any interruption, with a visible 3-2-1. */
  againMs: 3000,
} as const;

export const WIN_SCORE = 7;

/** Pearl speed after `n` returns, in units per second. */
export function speed(n: number, together: boolean): number {
  if (together) return Math.min(640, 240 + 8 * n);
  return n <= 20 ? 320 + 16 * n : Math.min(820, 640 + 6 * (n - 20));
}

export interface PebbleSkill {
  /** Steps before Pebble answers a pearl that turned toward it. */
  react: number;
  /** Base aiming error, and how much each return adds. */
  e: number;
  g: number;
  /** Units per second. */
  top: number;
  /** How much of a current Pebble takes into account, 0..1. */
  reads: number;
}
export const PEBBLE: Readonly<Record<ComfortLevel, PebbleSkill>> = {
  calm: { react: 21, e: 28, g: 1.5, top: 240, reads: 0 },
  rolling: { react: 15, e: 21, g: 1.05, top: 330, reads: 0.6 },
  choppy: { react: 10, e: 18, g: 0.8, top: 440, reads: 1 },
};
export const PEBBLE_WIDTH = 76;
export const PEBBLE_RETHINK = 6;
export const PEBBLE_LINGER = 20;

export const LIVE = {
  delayPad: 40,
  delayMin: 60,
  delayMax: 180,
  /** A pearl may catch up at 1.5 times its speed: its first half may shrink by a third. */
  catchUp: 1 / 3,
  silenceMs: 1500,
  /** Ask for a fresh serve when nothing has come of a slip or a pause for this long. */
  stuckMs: 3000,
  /** The other otter leans to where it hit the pearl for this long. */
  leanMs: 80,
  ease: 18,
  keepAliveMs: 1000,
  dropMs: 45_000,
} as const;

export const MILESTONES = [10, 25, 50, 100] as const;
export const COOP_WIN_AT = 15;
export const KEEP_MATCHES = 20;
