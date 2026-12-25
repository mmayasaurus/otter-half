// Documents, rewards, notices, feed and days, on the SDK and the meta facades.
import { useMemo } from 'react';
import { db, useCollection } from '@/core/sdk';

import { rewards } from '@/core/rewards';
import { deviceZone } from '@/core/services';
import { feed } from '@/core/feed';
import { notify } from '@/core/notify';
import { bumpStat } from '@/core/keepsakes';
import { addDays, dayKeyAt, diffDays, localDay, stampDay, useLocalDay } from '@/core/days';
import type { DaysPort, DocPort, MoneyPort, NewsPort, StoredDoc } from '../ports';

const ID = 'meta-onboarding';

const toStored = <T,>(d: { id: string; data: T; private: boolean; createdBy: string; locked: boolean }): StoredDoc<T> =>
  ({ id: d.id, data: d.data, private: d.private, createdBy: d.createdBy, ...(d.locked ? { locked: true } : null) });

export const docs: DocPort = {
  use<T>(coll: string) {
    const { docs: list, loading } = useCollection<T>(coll);
    return useMemo(() => ({ docs: list.map(toStored), loading }), [list, loading]);
  },
  load: (coll) => db.load(coll),
  get: <T,>(coll: string, id: string) => {
    const doc = db.get<T>(coll, id);
    return doc && toStored(doc);
  },
  set: async (coll, id, data, opts) => void (await db.set(coll, id, data, opts)),
  merge: async (coll, id, patch, opts) => void (await db.merge(coll, id, patch, opts)),
  del: (coll, id) => db.del(coll, id),
  update: async <T extends object>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined) =>
    void (await db.update<T>(coll, id, (cur) => fn(cur ?? undefined))),
};

export const money: MoneyPort = {
  grant: (key, sourceId) => rewards.grant({ key, moduleId: ID, sourceId }),
  pairHalf: (key, pairId) => rewards.pairHalf({ key, pairId, moduleId: ID }),
  starterShells: () => rewards.preview('milestone.starter').shells,
};

const STATS = { 'crates-both': `${ID}.cratesBoth`, 'raft-built': `${ID}.raftBuilt` } as const;
export const news: NewsPort = {
  send: async (n) => void (await notify.send({ ...n, to: 'partner', moduleId: ID })),
  resolve: async (tag) => void (await notify.resolve(tag)),
  post: async (p) => void (await feed.post({ ...p, moduleId: ID, actors: 'raft' })),
  bump: (stat) => void bumpStat(STATS[stat], 1, { for: 'raft' }),
};

export const days: DaysPort = {
  useToday: useLocalDay,
  today: () => localDay(),
  dayOf: (ms) => dayKeyAt(ms, deviceZone()),
  diff: diffDays,
  add: addDays,
  stampRitual: () => stampDay('ritual', ID),
};
