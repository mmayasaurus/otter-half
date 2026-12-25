// "Is this phone's copy of the collection current?" (spec 4.1, "Synced"). Pure; the hook in platform.ts feeds it.
//
// Why no reload after my part is confirmed: the server orders all writes and delivers, on one socket, every earlier
// change before the acknowledgement of mine. So when my part turns confirmed, an unsend that beat it has already been
// applied here. What an acknowledgement cannot cover is a lapse or a timed opening after a stretch offline; for that
// the copy counts as current only once the collection was refreshed, the socket is open, nothing is still being
// fetched, and the backlog the server replays right after a reconnect has had SETTLE_MS to land.

export const SETTLE_MS = 400;

export interface SyncInput {
  /** db.load() has resolved: the cache was read and a refresh from the server was attempted */
  loaded: boolean;
  online: boolean;
  syncing: boolean;
  now: number;
}
export interface SyncState {
  synced: boolean;
  wasOnline: boolean;
  /** when the replayed backlog can be considered applied */
  settledAt: number;
}

/** A hook that mounts while the connection is already up has not missed a reconnect: nothing to settle. */
export function initialSync(input: SyncInput): SyncState {
  return stepSync({ synced: false, wasOnline: input.online, settledAt: 0 }, input);
}

/** Once current, a copy stays current for as long as the connection lasts; losing the connection resets it. */
export function stepSync(prev: SyncState, input: SyncInput): SyncState {
  if (!input.online) return prev.synced || prev.wasOnline ? { synced: false, wasOnline: false, settledAt: 0 } : prev;
  const settledAt = prev.wasOnline ? prev.settledAt : input.now + SETTLE_MS;
  const synced = prev.synced || (input.loaded && !input.syncing && input.now >= settledAt);
  if (synced === prev.synced && prev.wasOnline && settledAt === prev.settledAt) return prev;
  return { synced, wasOnline: true, settledAt };
}

/** How long until the state can change by time alone; undefined when only an event can change it. */
export function syncDelay(state: SyncState, input: SyncInput): number | undefined {
  if (state.synced || !input.online || !input.loaded || input.syncing) return undefined;
  return Math.max(0, state.settledAt - input.now);
}
