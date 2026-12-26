// The live Platform: the only file of this kit that touches the document SDK.
import { ConflictError, OfflineError, db, now, session } from '@/core/sdk';
import { getPref, setPref } from '@/core/prefs';
import type { Platform, Who } from './port';

let connection = { online: false, syncing: true };
let shift = 0;
const watchers = new Set<() => void>();
session.subscribe(() => watchers.forEach((cb) => cb()));

/** RecapHost passes on what useConnection() says. */
export function setConnection(next: { online: boolean; syncing: boolean }): void {
  if (next.online === connection.online && next.syncing === connection.syncing) return;
  connection = { online: next.online, syncing: next.syncing };
  watchers.forEach((cb) => cb());
}

/** Dev builds only (window.__recapDev): moves this kit's own clock forward. */
export function shiftClock(ms: number): void {
  shift += ms;
}

function who(): Who | null {
  const { status, space, me } = session.get();
  if (status !== 'ready' || !space || !me) return null;
  const members = space.members.map(({ id, name, joinedAt }) => ({ id, name, joinedAt }));
  return { raftId: space.id, createdAt: space.createdAt, me: me.id, members: members.sort((a, b) => (a.id < b.id ? -1 : 1)) };
}

export const livePlatform: Platform = {
  who,
  now: () => now() + shift,
  online: () => connection.online,
  syncing: () => connection.syncing,
  load: (coll) => db.load(coll),
  loaded: (coll) => !db.isLoading(coll),
  get: (coll, id) => db.get(coll, id),
  list: (coll) => db.list(coll),
  async put(coll, id, data, rev) {
    if (!connection.online) return 'offline';
    try {
      await db.set(coll, id, data, { ifRev: rev });
      return 'ok';
    } catch (error) {
      if (error instanceof ConflictError) return 'conflict';
      if (error instanceof OfflineError) return 'offline';
      throw error;
    }
  },
  async update<T extends object>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined) {
    if (!connection.online) return 'offline';
    let changed = false;
    try {
      await db.update<T>(coll, id, (cur) => {
        const next = fn(cur);
        changed = next !== undefined;
        return next;
      });
      return changed ? 'ok' : 'unchanged';
    } catch (error) {
      if (error instanceof ConflictError || error instanceof OfflineError) return 'offline';
      throw error;
    }
  },
  async merge(coll, id, patch, opts) {
    await db.merge(coll, id, patch, opts);
  },
  subscribe: (coll, cb) => db.subscribe(coll, cb),
  onChange(cb) {
    watchers.add(cb);
    return () => {
      watchers.delete(cb);
    };
  },
  getPref,
  setPref,
};
