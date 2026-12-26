// The only file that talks to the platform's data layer and services (spec 11.5).
import { localDay } from '@/core/days';
import { activity, notify, rewards } from '@/core/services';
import { OfflineError, db, newId, now, session } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import { KIT } from './config';
import type { KitDb, KitDoc, Ports, Who } from './kitdb';

const plain = (doc: Doc): KitDoc => ({ id: doc.id, data: doc.data, createdBy: doc.createdBy });

export const appDb: KitDb = {
  get(coll, id) {
    const doc = db.get(coll, id);
    return doc && plain(doc);
  },
  list: (coll) => db.list(coll).map(plain),
  load: (coll) => db.load(coll),
  merge: (coll, id, patch, opts) => db.merge(coll, id, patch as Json, opts),
  mergeAll: (ops) => db.batch(ops.map((op) => ({ op: 'merge', coll: op.coll, id: op.id, patch: op.patch as Json }))),
  inc: (coll, id, field, by) => db.inc(coll, id, field, by),
  subscribe: (coll, cb) => db.subscribe(coll, cb),
};

let lastSession: unknown = null;
let lastWho: Who | null = null;
function who(): Who | null {
  const current = session.get();
  if (current !== lastSession) {
    lastSession = current;
    const { me, space } = current;
    lastWho = me && space
      ? {
          me: me.id,
          members: [...space.members].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1)).map((m) => m.id),
          names: Object.fromEntries(space.members.map((m) => [m.id, m.name])),
          spaceId: space.id,
          raftName: space.name,
          createdAt: space.createdAt,
        }
      : null;
  }
  return lastWho;
}

export const appPorts: Ports = {
  who,
  onWho: (cb) => session.subscribe(cb),
  now,
  // The app's day turns at 04:00, like the Tide Chart and dateLabel().
  dayOf: (ms) => localDay(undefined, ms),
  newId,
  async pay({ key, reason, shells, pearls }) {
    // No Bond XP: without `xp` the service would add its usual share. Quiet: the Logbook tells its own news.
    const receipt = await rewards.grant({
      feature: KIT, reason, key, uncapped: true, quiet: true, xp: 0, ...(shells ? { shells } : {}), ...(pearls ? { pearls } : {}),
    });
    return { shells: receipt.shells, duplicate: receipt.duplicate };
  },
  async spend(shells, reason, key) {
    try {
      return (await rewards.spend({ feature: KIT, reason, shells, key })) ? 'ok' : 'insufficient';
    } catch (error) {
      if (error instanceof OfflineError) return 'offline';
      throw error;
    }
  },
  refund: (key) => rewards.refund(key),
  post: ({ line, icon, link, key, actor }) =>
    activity.post({ feature: KIT, text: line, icon, link, key, together: actor === 'raft' }),
  notice: ({ tag, title, body, link }) => notify.partner({ feature: KIT, title, body, link, key: tag, kind: 'info' }),
  resolveNotice: (tag) => notify.clear(tag),
  report(what, error) {
    // Being at sea is not a fault; the engine comes back to it.
    if (!(error instanceof OfflineError)) console.warn(`[${KIT}] ${what}`, error);
  },
  strict: import.meta.env.DEV,
};
