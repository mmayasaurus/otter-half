// One pointer state machine per message row: tap, double-tap, long-press and swipe-to-reply share one
// classifier so the gestures never fight each other (spec 4.4, 4.5, 3.3).
import { MOVE_TOLERANCE_PX, SWIPE_MAX_PX, SWIPE_REPLY_PX } from '../model';

export type Intent = 'undecided' | 'swipe' | 'scroll';

const ENGAGE_PX = 10;
const ENGAGE_TAN = Math.tan((30 * Math.PI) / 180);

/** Decide what a drag is: a rightward swipe (over 10 px, under 30° from horizontal) or a vertical scroll. */
export function classify(dx: number, dy: number): Intent {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (dx > ENGAGE_PX && ay <= ax * ENGAGE_TAN) return 'swipe';
  if (ay > MOVE_TOLERANCE_PX || ax > ENGAGE_PX) return 'scroll';
  return 'undecided';
}

/** The bubble follows the finger with rubber-banding and never travels past SWIPE_MAX_PX. */
export function rubberBand(dx: number): number {
  if (dx <= 0) return 0;
  if (dx <= SWIPE_REPLY_PX) return dx;
  const over = dx - SWIPE_REPLY_PX;
  const room = SWIPE_MAX_PX - SWIPE_REPLY_PX;
  return SWIPE_REPLY_PX + room * (1 - 1 / (1 + over / room));
}

export function pastThreshold(dx: number): boolean {
  return dx >= SWIPE_REPLY_PX;
}

/** A press that moved more than the tolerance is no longer a tap or a long-press. */
export function movedTooFar(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > MOVE_TOLERANCE_PX;
}

export const DOUBLE_TAP_MS = 280;
export function isDoubleTap(lastTapAt: number, t: number): boolean {
  return lastTapAt > 0 && t - lastTapAt <= DOUBLE_TAP_MS;
}
