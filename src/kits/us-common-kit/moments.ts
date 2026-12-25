// moment(): the only way Together touches rewards, the feed and Raft numbers (spec 4.10). Table and planner
// are in momentRules.ts; this file carries a plan out.
import { db } from '@/core/sdk';
import { activity, day, rewards } from '@/core/services';
import { people } from './ctx';
import { markId } from './ids';
import { US_MOMENTS, countFor, planMoment, withCount, type DayCounts } from './momentRules';
import { COLL, DEV, NUMBERS_ID, background, local, report } from './platform';
import { refLink } from './refLink';
import type { MomentOpts, UsMomentKind } from './types';

/** Tell the Raft something happened. Safe offline, from both phones and more than once; never throws once primed. */
export function moment(kind: UsMomentKind, opts: MomentOpts = {}): void {
  const p = people();
  if (!p) return;
  try {
    const today = day.today();
    const counts = local.get<DayCounts | null>('momentCounts', p.tag, null);
    const def = Object.hasOwn(US_MOMENTS, kind) ? US_MOMENTS[kind] : undefined;
    const plan = planMoment(def, kind, opts, { tag: p.tag, today, countToday: countFor(counts, kind, today), linkOf: refLink });
    if (plan.warn && DEV) console.warn(`us-common-kit: ${plan.warn}`);
    if (plan.mark && !db.get(COLL.marks, plan.mark.id)) background(`marking ${kind}`, db.set(COLL.marks, plan.mark.id, plan.mark.data));
    if (plan.inc) background(`counting ${kind}`, db.inc(COLL.profile, NUMBERS_ID, plan.inc.field, plan.inc.by));
    if (plan.bumpCountTo != null) local.set('momentCounts', p.tag, withCount(counts, kind, today, plan.bumpCountTo));
    // xp is always explicit: without it the platform would derive some from the Shells and Pearls.
    if (plan.actorGrant) background(`rewarding ${kind}`, rewards.grant({ xp: 0, ...plan.actorGrant }));
    if (plan.raftGrant) background(`rewarding ${kind}`, rewards.grant({ xp: 0, ...plan.raftGrant }));
    if (plan.feed) background(`posting ${kind}`, activity.post(plan.feed));
  } catch (error) {
    report(`moment ${kind}`, error);
  }
}

/** Has this keyed moment already been fired, by either phone? Sync, from the cache. */
export function hasMoment(kind: UsMomentKind, key: string): boolean {
  const marked = Object.hasOwn(US_MOMENTS, kind) ? (US_MOMENTS[kind].markAs ?? kind) : kind;
  return people() != null && db.get(COLL.marks, markId(marked, key)) !== undefined;
}
