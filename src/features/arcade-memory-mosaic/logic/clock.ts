// The stopwatch (spec 4.11): time on the table, counted once when both are puzzling.
import type { Seat } from '../types';

export const IDLE_MS = 60_000;
export const FLUSH_MS = 10_000;
const MAX_STEP_MS = 1000;

export interface ActiveInput { visible: boolean; paused: boolean; done: boolean; lastTouchMs: number; nowMs: number }

export const isActive = (i: ActiveInput): boolean => i.visible && !i.paused && !i.done && i.nowMs - i.lastTouchMs < IDLE_MS;

/** When both are active only the lower seat's phone counts. */
export const isCounting = (iAmActive: boolean, partnerActive: boolean, mySeat: Seat): boolean =>
  iAmActive && (!partnerActive || mySeat === 0);

/** One step of the count; a long frame (a phone waking up) adds at most a second. */
export const clockStep = (counting: boolean, dtMs: number): number =>
  counting ? Math.max(0, Math.min(MAX_STEP_MS, dtMs)) : 0;
