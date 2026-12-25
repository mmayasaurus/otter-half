// Together Days: the counting step and milestone healing (spec 4.3). Either phone may run it, any number of times.
import { hasDay } from './bits';
import { casUpdate } from './cas';
import { COLL, STATE_RAFT } from './config';
import type { RaftRhythmState } from './docs';
import { countBothDay, isBoth, milestoneKey } from './marks';
import { crew, db, serverNow } from './platform';
import { port } from './ports';
import { milestone } from './purse';
import { allDays, completeRaftState, raftState } from './store';
import { t } from './strings';

export async function countDays(): Promise<void> {
  const c = crew();
  if (!c || c.members.length < 2) return;
  const counted = raftState().both;
  const fresh = allDays().filter((d) => isBoth(d.data, c.members) && !hasDay(counted, d.id)).map((d) => d.id).sort();
  if (fresh.length > 0) {
    const at = serverNow();
    const result = await casUpdate<RaftRhythmState>(COLL.state, STATE_RAFT, (cur) => {
      const before = completeRaftState(cur);
      const after = fresh.reduce((state, day) => countBothDay(state, day, at), before);
      return after === before ? undefined : after;
    });
    if (!result.ok) return;
  }
  await payMilestones();
}

/** Posted by this phone since it started; the feed's own key covers the other phone and later starts. */
const posted = new Set<number>();

/** Grant every milestone that is not marked paid yet. The economy pays a repeat only once. */
async function payMilestones(): Promise<void> {
  for (const [key, m] of Object.entries(raftState().milestones)) {
    if (m.paid) continue;
    const n = Number(key);
    const paid = await milestone(milestoneKey(n), String(n));
    if (!posted.has(n)) {
      posted.add(n);
      port('postFeed', {
        kind: 'rhythm.milestone',
        line: t('feed.milestone', { n }),
        predicate: t('did.milestone', { n }),
        actors: 'raft',
        weight: 3,
        dedupeKey: `rhythm.milestone:${n}`,
      });
    }
    if (paid) await db.merge(COLL.state, STATE_RAFT, { milestones: { [key]: { paid: true } } });
  }
}
