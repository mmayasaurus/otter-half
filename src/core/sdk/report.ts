// What useConnection() says, derived from the raw state so that it changes only when there is something to tell.
// Saving something while online takes a moment and is not news: a write counts as waiting once it has waited for
// WRITE_GRACE, or as soon as the phone is offline.

import type { ConnectionState } from './types';

export const WRITE_GRACE = 600;
export const QUIET = 60; // back-to-back refreshes read as one

export interface RawConnection {
  online: boolean;
  /** collections are being read from the server */
  refreshing: boolean;
  pendingWrites: number;
  /** Date.now() when the oldest unconfirmed write was made; null without one */
  oldestWrite: number | null;
}

export interface ConnectionReport {
  get(): ConnectionState;
  /** the raw state may have changed */
  update(): void;
}

export function createConnectionReport(read: () => RawConnection, changed: () => void): ConnectionReport {
  let state: ConnectionState = { online: false, syncing: false, pendingWrites: 0 };
  let lastRefreshing = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function update(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    const raw = read();
    const now = Date.now();
    let again = Infinity;

    if (raw.refreshing) lastRefreshing = now;
    const quietIn = lastRefreshing + QUIET - now;
    const refreshing = raw.refreshing || (state.syncing && quietIn > 0);
    if (refreshing && !raw.refreshing) again = quietIn;

    let pendingWrites = raw.pendingWrites;
    if (raw.online && pendingWrites > 0 && state.pendingWrites === 0) {
      const dueIn = (raw.oldestWrite ?? 0) + WRITE_GRACE - now;
      if (dueIn > 0) {
        pendingWrites = 0;
        again = Math.min(again, dueIn);
      }
    }
    if (again < Infinity) timer = setTimeout(update, again);

    const next: ConnectionState = { online: raw.online, syncing: refreshing || (raw.online && pendingWrites > 0), pendingWrites };
    if (next.online === state.online && next.syncing === state.syncing && next.pendingWrites === state.pendingWrites) return;
    state = next;
    changed();
  }

  return { get: () => state, update };
}
