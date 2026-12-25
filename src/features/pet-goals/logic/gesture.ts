// What a finger on a goal row means: a tap, a long press (the tiny version), a swipe (not today) or a scroll.
// Pure: the row component feeds in pointer positions and times and acts on the answers.

export const GESTURE = {
  /** hold this long without moving for the tiny version; a release before it is a tap */
  holdMs: 450,
  /** moving this far ends a tap or a long press */
  slopPx: 10,
  /** sideways travel before the row starts to follow the finger */
  lockPx: 12,
  /** letting go past this share of the row's width sets the goal aside */
  swipeShare: 0.35,
  /** a flick: at least this fast (px per ms) and this far */
  flickSpeed: 0.6,
  flickPx: 40,
  /** speed is measured over the last stretch of the movement only */
  speedWindowMs: 100,
} as const;

/** press: could still become anything · swipe: the row follows the finger · dead: over, or the page is scrolling */
export type GesturePhase = 'press' | 'swipe' | 'dead';

export interface GestureState {
  phase: GesturePhase;
  x0: number;
  y0: number;
  t0: number;
  /** current sideways travel; negative is left */
  dx: number;
  /** recent positions, oldest first */
  trail: readonly { x: number; t: number }[];
  /** the finger has moved too far for this to still be a long press */
  moved: boolean;
}

export type GestureEnd = 'tap' | 'swipe' | 'none';

export function gestureStart(x: number, y: number, t: number): GestureState {
  return { phase: 'press', x0: x, y0: y, t0: t, dx: 0, trail: [{ x, t }], moved: false };
}

export function gestureMove(s: GestureState, x: number, y: number, t: number): GestureState {
  if (s.phase === 'dead') return s;
  const dx = x - s.x0;
  const dy = y - s.y0;
  const trail = [...s.trail.filter((p) => t - p.t <= GESTURE.speedWindowMs), { x, t }];
  if (s.phase === 'swipe') return { ...s, dx, trail };
  const moved = s.moved || Math.hypot(dx, dy) >= GESTURE.slopPx;
  // Mostly up or down: the page is scrolling, and this row has no further say.
  if (moved && Math.abs(dy) >= Math.abs(dx)) return { ...s, dx: 0, trail, moved, phase: 'dead' };
  if (Math.abs(dx) >= GESTURE.lockPx) return { ...s, dx, trail, moved, phase: 'swipe' };
  return { ...s, dx: 0, trail, moved };
}

/** True while a long press can still complete. */
export function canHold(s: GestureState): boolean {
  return s.phase === 'press' && !s.moved;
}

/** Leftward speed over the last stretch, in px per ms (0 when moving right or standing still). */
export function leftSpeed(s: GestureState, t: number): number {
  const recent = s.trail.filter((p) => t - p.t <= GESTURE.speedWindowMs);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = Math.max(1, t - first.t);
  return Math.max(0, (first.x - last.x) / dt);
}

export function gestureEnd(s: GestureState, t: number, width: number): GestureEnd {
  if (s.phase === 'press') return !s.moved && t - s.t0 < GESTURE.holdMs ? 'tap' : 'none';
  if (s.phase !== 'swipe' || s.dx >= 0) return 'none';
  const far = -s.dx;
  if (width > 0 && far > width * GESTURE.swipeShare) return 'swipe';
  return far >= GESTURE.flickPx && leftSpeed(s, t) >= GESTURE.flickSpeed ? 'swipe' : 'none';
}

/** How far the row is drawn from its place: it follows a left swipe, and only leans when it cannot be set aside. */
export function rowOffset(dx: number, enabled: boolean): number {
  if (dx < 0 && enabled) return dx;
  const lean = 18 * (1 - Math.exp(-Math.abs(dx) / 60));
  return dx === 0 ? 0 : Math.sign(dx) * lean;
}
