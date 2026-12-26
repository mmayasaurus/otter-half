import type { ComfortLevel } from '@/kits/arcade-kit';

/** 0 defends the bottom of the court, 1 the top. */
export type Seat = 0 | 1;
export type ModeId = 'sofa' | 'pebble' | 'rally' | 'live' | 'rally-live';
export type LocalMode = 'sofa' | 'pebble' | 'rally';
export type LiveMode = 'live' | 'rally-live';

export const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
export const isTogether = (mode: ModeId): boolean => mode === 'rally' || mode === 'rally-live';

export interface Band { cy: number; h: number; a: number }
export interface Pearl { x: number; y: number; vx: number; vy: number; v: number; spin: number }
export interface Paddle {
  x: number;
  targetX: number;
  width: number;
  /** Speed over the last few steps, newest last. */
  vel: number[];
}

/** What moved one otter during one step. */
export interface SeatInput {
  /** Finger travel, already multiplied by the drag factor. */
  dx?: number;
  /** A held arrow key. */
  dir?: -1 | 0 | 1;
  /** Go here (Pebble and the development autopilot), at `top` units per second at most. */
  to?: number;
  top?: number;
}

export type VolleyEvent =
  | { t: 'serve'; toward: Seat }
  | { t: 'return'; seat: Seat; n: number; x: number; edge: number }
  | { t: 'wall'; x: number; y: number }
  | { t: 'save'; seat: Seat }
  | { t: 'slip'; seat: Seat }
  | { t: 'score'; seat: Seat }
  | { t: 'tide'; bands: Band[] }
  | { t: 'over'; winner: Seat | null };

export type { ComfortLevel };
