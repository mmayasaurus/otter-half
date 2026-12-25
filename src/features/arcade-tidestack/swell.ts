// Swell Duel maths: the incoming queue, cancelling, landing and arming. Pure integer functions used by sim.ts.

import { SEND } from './rules';

export interface SwellEntry {
  rows: number;
  armed: boolean;
}

/** Swell rows a lock produces: the row table, +1 when it continues a chain, +2 for a clean raft. */
export function swellOut(rowsCleared: number, chain: number, cleanRaft: boolean): number {
  if (rowsCleared <= 0) return 0;
  return (SEND[Math.min(rowsCleared, 4)] ?? 0) + (chain >= 2 ? 1 : 0) + (cleanRaft ? 2 : 0);
}

export interface SwellResolution {
  /** Rows of incoming swell cancelled by this lock. */
  cancelled: number;
  /** Rows left over to send to the partner. */
  sent: number;
  /** Rows of armed swell that landed (before the comfort multiplier). */
  landed: number;
  /** Whole rows to add to the pending tide rises. */
  rises: number;
  /** The new half-row carry, 0 or 1. */
  carry: 0 | 1;
}

/**
 * What happens to the incoming queue at a lock, in order: cancel (oldest first, row for row), send the
 * rest, land every entry that is still armed, then arm what remains. Mutates `queue` in place.
 * `halves` is the receiver's comfort multiplier in half-rows (calm 1, rolling 2, choppy 3).
 */
export function resolveSwells(queue: SwellEntry[], out: number, carry: number, halves: number): SwellResolution {
  // 1. Cancel.
  let left = out;
  let cancelled = 0;
  while (left > 0 && queue.length > 0) {
    const head = queue[0];
    const take = Math.min(head.rows, left);
    head.rows -= take;
    left -= take;
    cancelled += take;
    if (head.rows <= 0) queue.shift();
  }
  // 2. Send: `left` is what the screen drains from the outbox.
  // 3. Land every entry still armed.
  let armedRows = 0;
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].armed) {
      armedRows += queue[i].rows;
      queue.splice(i, 1);
    }
  }
  let rises = 0;
  let nextCarry: 0 | 1 = carry ? 1 : 0;
  if (armedRows > 0) {
    const half = (carry ? 1 : 0) + armedRows * halves;
    rises = half >> 1;
    nextCarry = (half & 1) as 0 | 1;
  }
  // 4. Arm what is left.
  for (let i = 0; i < queue.length; i++) queue[i].armed = true;
  return { cancelled, sent: left, landed: armedRows, rises, carry: nextCarry };
}

/** Total rows waiting in a queue. */
export function queuedRows(queue: readonly SwellEntry[]): number {
  let n = 0;
  for (let i = 0; i < queue.length; i++) n += queue[i].rows;
  return n;
}

/** Rows that will land at the next lock unless cancelled. */
export function armedRows(queue: readonly SwellEntry[]): number {
  let n = 0;
  for (let i = 0; i < queue.length; i++) if (queue[i].armed) n += queue[i].rows;
  return n;
}
