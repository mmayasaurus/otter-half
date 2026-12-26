// Paying out a night both of us rafted up (spec 4.6). Separate from raft.ts so the reconciler can use it alone.
import { db } from '@/core/sdk';
import { link } from '@/core/nav';
import { activity, notify, rewards, stats } from '@/core/services';
import { COLL, COVE, KIT_ID } from './constants';
import { RAFT, REWARD_REASON } from './content/copy';
import { lastHolder } from './logic/raftMath';
import { crew, nightOf } from './store';
import type { LocalDay } from './types';

/** The collapse key of "there is a paw free" for one night. */
export const raftSoloKey = (night: LocalDay): string => `${KIT_ID}:raftsolo:${night}`;

const running = new Map<LocalDay, Promise<void>>();

/** Exactly one Pearl per night, whichever phone gets here first. Idempotent. */
export function settleNight(night: LocalDay): Promise<void> {
  const current = running.get(night);
  if (current) return current;
  const task = (async () => {
    const doc = nightOf(night);
    if (!doc || doc.paid || Object.keys(doc.holds).length < 2) return;
    const key = `${KIT_ID}:raft:${night}`;
    await rewards.grant({ feature: KIT_ID, reason: REWARD_REASON.rafted, pearls: 1, xp: COVE.raftBothXp, key });
    await activity.post({ feature: 'pet-cove', text: RAFT.feedBoth, link: link('pet-cove'), together: true, key });
    if (lastHolder(doc) === crew().me.id) await stats.record(KIT_ID, { result: 'done', mode: 'raft-up', vs: 'partner', key });
    await notify.clear(raftSoloKey(night));
    await db.merge(COLL.nights, night, { paid: true });
  })().finally(() => running.delete(night));
  running.set(night, task);
  return task;
}
