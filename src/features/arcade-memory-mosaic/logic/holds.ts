// Live holds and soft locks (spec 4.8): a pure reducer over the partner's best-effort messages.
import type { LiveMsg, Offset, Seat } from '../types';

export const HOLD_MS = 5000;
export const DRAG_EVERY_MS = 80;
export const KEEP_ALIVE_MS = 1500;

export interface Hold extends Offset {
  /** Some piece of the held group. */
  g: number;
  /** Local monotonic clock. */
  until: number;
}

export interface HoldState {
  hold: Hold | null;
  /** Highest message counter seen. */
  last: number;
}

export const NO_HOLD: HoldState = { hold: null, last: 0 };

export const holdActive = (hold: Hold | null, nowMs: number): boolean => !!hold && nowMs < hold.until;

export interface ReceiveContext {
  puzzleId: string;
  nowMs: number;
  mySeat: Seat;
  /** Is piece `g` in the group I am holding right now? */
  iHold: (g: number) => boolean;
}

export type HoldEvent =
  | { kind: 'held' }
  | { kind: 'dropped'; g: number; at: Offset; snapped: boolean }
  | { kind: 'cancelled'; g: number }
  /** Same piece, same moment: I keep it and say so with a `drag`. */
  | { kind: 'keep' }
  /** Same piece, same moment: they keep it, my hold ends without a word. */
  | { kind: 'yield' };

export function receive(state: HoldState, msg: LiveMsg, ctx: ReceiveContext): { state: HoldState; event: HoldEvent | null } {
  if (msg.p !== ctx.puzzleId || !(msg.n > state.last)) return { state, event: null };
  const last = msg.n;
  if (msg.t === 'drop') {
    return { state: { hold: null, last }, event: { kind: 'dropped', g: msg.g, at: { ox: msg.ox, oy: msg.oy }, snapped: msg.snapped } };
  }
  if (msg.t === 'cancel') return { state: { hold: null, last }, event: { kind: 'cancelled', g: msg.g } };
  const clash = ctx.iHold(msg.g);
  if (clash && ctx.mySeat === 0) return { state: { ...state, last }, event: { kind: 'keep' } };
  const hold: Hold = { g: msg.g, ox: msg.ox, oy: msg.oy, until: ctx.nowMs + HOLD_MS };
  return { state: { hold, last }, event: { kind: clash ? 'yield' : 'held' } };
}

/** Clears a hold that has run out. */
export function expire(state: HoldState, nowMs: number): HoldState {
  return state.hold && !holdActive(state.hold, nowMs) ? { ...state, hold: null } : state;
}

/**
 * The next message counter. It starts at the shared clock, so a phone that reloads mid-evening still counts
 * upwards from the other phone's point of view.
 */
export const nextCounter = (last: number, nowMs: number): number => Math.max(last + 1, Math.floor(nowMs));
