// Comfort settings and the confirm policy (spec 4.17), the pure part.
import type { Comfort } from './types';

export const DEFAULT_COMFORT: Comfort = {
  confirm: 'auto',
  drag: true,
  speed: 1,
  autoForced: true,
  learnerHints: 'auto',
  leftHanded: false,
  pieceStyle: 'default',
  boardTheme: 'default',
  fourColourSuits: false,
  largeIndex: false,
  cardBack: 'default',
  diceSkin: 'default',
};

const CHOICES: { [K in keyof Comfort]?: readonly unknown[] } = {
  confirm: ['auto', 'always', 'never'],
  speed: [0.5, 1, 2, 'off'],
  learnerHints: ['auto', 'on', 'off'],
};

/** A stored document merged over the defaults; values of the wrong kind fall back to the default. */
export function resolveComfort(raw: unknown): Comfort {
  const source = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...DEFAULT_COMFORT };
  for (const key of Object.keys(DEFAULT_COMFORT) as (keyof Comfort)[]) {
    const value = source[key];
    const allowed = CHOICES[key];
    if (allowed ? allowed.includes(value) : typeof value === typeof DEFAULT_COMFORT[key]) out[key] = value;
  }
  return out as unknown as Comfort;
}

/** Cells smaller than this always preview before they commit. */
const SMALL_CELL_PX = 36;

/** How a tap on a move should behave. First match wins; see the README for what each result means. */
export function confirmPolicy(i: {
  live: boolean;
  cellPx?: number;
  reveals: boolean;
  multiStep: boolean;
  comfort: Comfort;
}): 'instant' | 'instant-undo' | 'preview' | 'explicit' {
  if (i.reveals) return 'explicit';
  if (i.multiStep) return 'preview';
  if (i.comfort.confirm === 'always') return 'preview';
  if (i.comfort.confirm === 'never') return i.live ? 'instant-undo' : 'instant';
  if (i.cellPx !== undefined && i.cellPx < SMALL_CELL_PX) return 'preview';
  return i.live ? 'instant-undo' : 'preview';
}
