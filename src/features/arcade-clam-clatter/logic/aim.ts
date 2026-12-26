// Aiming (spec 3.2, 4.3): from a finger to one whole number, and the honest dotted line that belongs to it.
import type { ComfortLevel } from '@/kits/arcade-kit';
import { AIM_MAX, LAUNCH_Y } from './constants';
import { createLaunch, type SimEvent, type WallCells } from './sim';

/** Below this the finger is "at home" and holds fire. */
const NEAR = 28;
const DIAL_FACTOR = 4;
/** A movement shorter than this never launches. */
export const MIN_DRAG = 6;
export const AIM_NUDGE = 4;

export const clampAim = (aim: number): number => Math.max(-AIM_MAX, Math.min(AIM_MAX, Math.round(aim))) + 0;

/** `dx` = finger x minus launch x, `up` = launch y minus finger y. Null holds fire. */
export function aimFromPoint(dx: number, up: number): number | null {
  if (up <= 8 || dx * dx + up * up < NEAR * NEAR) return null;
  return clampAim((1000 * dx) / (up + Math.sqrt(dx * dx + up * up)));
}

/** Dial mode: about half a degree per unit of sideways movement. */
export const dialAim = (aimAtDown: number, dx: number): number => clampAim(aimAtDown + Math.round(DIAL_FACTOR * dx));

// ---------------------------------------------------------------- the dotted line

interface PreviewRule {
  /** The line ends at this bounce … */
  stopAt: number;
  /** … or this far after the one before it … */
  tail: number;
  /** … or after this many units. */
  max: number;
}

const PREVIEW: Record<ComfortLevel, PreviewRule> = {
  calm: { stopAt: 3, tail: 48, max: 900 },
  rolling: { stopAt: 2, tail: 96, max: 600 },
  choppy: { stopAt: 1, tail: Infinity, max: 160 },
};

export const DOT_GAP = 12;

export interface Preview {
  /** x, y, x, y … one dot every 12 units. */
  dots: number[];
  /** Where the pearl bounces: x, y, x, y … */
  rings: number[];
  /** Where the line ends. */
  end: [number, number];
  length: number;
}

/** The path of the first pearl, taken from the real simulation, so that it never lies. */
export function tracePreview(wall: WallCells, launchX: number, aim: number, level: ComfortLevel): Preview {
  const rule = PREVIEW[level];
  const sim = createLaunch(wall, launchX, aim, 1);
  const dots: number[] = [];
  const rings: number[] = [];
  let x = launchX;
  let y = LAUNCH_Y;
  let length = 0;
  let nextDot = DOT_GAP;
  let limit = rule.max;
  let bounces = 0;

  /** Walks a straight piece, dropping dots. Returns false when the line ends on the way. */
  const walk = (tx: number, ty: number): boolean => {
    const dx = tx - x;
    const dy = ty - y;
    const piece = Math.sqrt(dx * dx + dy * dy);
    const room = limit - length;
    const go = Math.min(piece, room);
    while (nextDot <= length + go) {
      const k = piece === 0 ? 0 : (nextDot - length) / piece;
      dots.push(x + dx * k, y + dy * k);
      nextDot += DOT_GAP;
    }
    const k = piece === 0 ? 0 : go / piece;
    x += dx * k;
    y += dy * k;
    length += go;
    return piece < room;
  };

  let open = true;
  const bounce = (e: SimEvent): void => {
    if (!open || (e.t !== 'hit' && e.t !== 'edge')) return;
    open = walk(e.x, e.y);
    if (!open) return;
    bounces++;
    rings.push(e.x, e.y);
    if (bounces >= rule.stopAt) open = false;
    else if (bounces === rule.stopAt - 1) limit = Math.min(limit, length + rule.tail);
  };
  while (open && !sim.done()) {
    sim.step(bounce);
    const p = sim.pearls[0]!;
    if (open) open = walk(p.x, p.y);
  }
  return { dots, rings, end: [x, y], length };
}

// ---------------------------------------------------------------- words for a place

export type Spot = 'left-bank' | 'left' | 'centre' | 'right' | 'right-bank';

export function spotOf(launchX: number): Spot {
  if (launchX < 84) return 'left-bank';
  if (launchX < 144) return 'left';
  if (launchX <= 192) return 'centre';
  return launchX <= 252 ? 'right' : 'right-bank';
}

/** The angle of an aim in whole degrees, for people and screen readers. Display only: arctangent by series, no rules. */
export function degreesOf(aim: number): number {
  // aim / 1000 is the tangent of half the angle; atan(t) = t - t³/3 + … after halving once for fast convergence.
  const t = aim / 1000;
  const h = t / (1 + Math.sqrt(1 + t * t));
  const h2 = h * h;
  const atan = h * (1 - h2 * (1 / 3 - h2 * (1 / 5 - h2 * (1 / 7 - h2 * (1 / 9 - h2 / 11)))));
  return Math.round((4 * atan * 180) / Math.PI) + 0;
}
