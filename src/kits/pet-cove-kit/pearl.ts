// The Pearl half: one compare-and-set step per member and local day (spec 4.4).
import { useMemo } from 'react';
import { OfflineError, db, now, useSession } from '@/core/sdk';
import { link } from '@/core/nav';
import { activity, notify, rewards, stats, useToday as useDayKey } from '@/core/services';
import { COLL, COVE, KIT_ID } from './constants';
import { PEARL, REWARD_REASON, TOAST } from './content/copy';
import { useEngine, useLists } from './hooks';
import { addDays } from './logic/dates';
import { pearlStep, pearlWithdraw } from './logic/pearlMath';
import { notice } from './notices';
import { payBack } from './payback';
import { crew, markId, markOf, marks, pearlDoc, report } from './store';
import type { DayMark, LocalDay, PearlDoc, PearlHalfView, PearlOutcome, PearlStepResult } from './types';

// Steps of this phone run one after another, so an undo can never overtake the step it takes back.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

const spareKey = (d: LocalDay, me: string): string => `${KIT_ID}:spare:${markId(d, me)}`;

/** My days before `d` whose half has not reached the raft yet, oldest first. */
export function owedBefore(d: LocalDay): DayMark[] {
  const me = crew().me.id;
  const from = addDays(d, -COVE.settleLookbackDays);
  return marks().filter((m) => m.by === me && m.p === 'pending' && m.n >= 1 && m.day >= from && m.day < d).sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** What the committed document says about a step that an earlier run of this phone already made. */
function recover(doc: PearlDoc, me: string, d: LocalDay): { outcome: PearlOutcome; sameDay: boolean; pairKey?: string } {
  if (doc.last?.by === me && doc.last.day === d) return { outcome: 'completed', sameDay: doc.last.sameDay, pairKey: doc.last.pairKey };
  // My half was set that day and may have been matched since. (A spare half reads the same here: then its two
  // Shells stay unpaid, which only happens when the app was closed between two writes.)
  return { outcome: 'set', sameDay: false };
}

async function finish(d: LocalDay, step: Pick<PearlStepResult, 'outcome' | 'sameDay' | 'pairKey'>, quiet: boolean): Promise<void> {
  const { me } = crew();
  if (step.outcome === 'completed' && step.pairKey) {
    const key = `${KIT_ID}:pearl:${step.pairKey}`;
    await rewards.grant({ feature: KIT_ID, reason: REWARD_REASON.pearl, pearls: 1, xp: step.sameDay ? COVE.pearlPairXpSameDay : COVE.pearlPairXp, key, quiet });
    await notify.partner({ feature: 'pet-cove', kind: 'info', title: PEARL.notifyTitle, body: PEARL.notifyBody, link: link('pet-cove'), key });
    await activity.post({ feature: 'pet-cove', text: PEARL.feed, link: link('pet-cove'), together: true, key });
    await stats.record(KIT_ID, { result: 'done', mode: 'pearl-pair', vs: 'partner', key });
  } else if (step.outcome === 'spare') {
    await rewards.grant({ feature: KIT_ID, reason: REWARD_REASON.spare, shells: COVE.spareHalfShells, key: spareKey(d, me.id), quiet });
  }
  await db.merge(COLL.days, markId(d, me.id), { p: step.outcome === 'already' ? 'set' : step.outcome });
}

/**
 * Take my step for one of my days, if it is still owed. Offline it stays pending for the reconciler. Earlier days go
 * first: the raft only takes steps forward, so today's half would otherwise cost me yesterday's. `quiet`: a care toast
 * already tells the predicted outcome.
 */
export function settlePearl(d: LocalDay, predicted?: PearlOutcome, quiet = false): Promise<void> {
  return inOrder(async () => {
    for (const earlier of owedBefore(d)) if (!(await takeStep(earlier.day))) return;
    await takeStep(d, predicted, quiet);
  });
}

/** False when the step is still owed afterwards. */
async function takeStep(d: LocalDay, predicted?: PearlOutcome, quiet = false): Promise<boolean> {
  const { me } = crew();
  const mark = markOf(d, me.id);
  if (!mark || mark.n < 1 || mark.p !== 'pending') return true;
  const at = mark.first ?? now();
  let step: PearlStepResult | undefined;
  try {
    const saved = await db.update<PearlDoc>(COLL.raft, 'pearl', (cur) => {
      step = pearlStep(cur, me.id, d, at);
      return step.next;
    });
    if (!step) return true;
    const done = step.outcome === 'already' && saved?.data ? recover(saved.data, me.id, d) : step;
    await finish(d, done, quiet && done.outcome === predicted);
    if (predicted && predicted !== 'already' && done.outcome !== predicted) {
      if (done.outcome === 'set') notice(TOAST.correctionSet);
      else if (done.outcome === 'completed') notice(TOAST.correctionCompleted);
    }
    return true;
  } catch (error) {
    if (!(error instanceof OfflineError)) report('the Pearl half', error);
    return false;
  }
}

/** Undo: my day has no entries left, so a half set that day comes back off the raft if nobody matched it. */
export function withdrawPearl(d: LocalDay): Promise<void> {
  return inOrder(async () => {
    const { me } = crew();
    const mark = markOf(d, me.id);
    if (!mark || mark.n >= 1) return;
    if (mark.p === 'pending') {
      await db.merge(COLL.days, markId(d, me.id), { p: null });
      return;
    }
    if (mark.p === 'spare') await payBack(spareKey(d, me.id)); // the mark stays: one spare half a day, taken back or not
    if (mark.p !== 'set') return;
    let taken = false;
    try {
      await db.update<PearlDoc>(COLL.raft, 'pearl', (cur) => {
        taken = cur?.waiting?.by === me.id && cur.waiting.day === d;
        return cur && taken ? pearlWithdraw(cur, me.id, d) : cur;
      });
      if (taken) await db.merge(COLL.days, markId(d, me.id), { p: null });
    } catch (error) {
      // Offline: the half simply stays on the raft; logging again today will not set a second one.
      if (!(error instanceof OfflineError)) report('taking the Pearl half back', error);
    }
  });
}

export function usePearlHalf(): PearlHalfView {
  useEngine();
  const today = useDayKey();
  const lists = useLists([COLL.raft]);
  const meId = useSession().me?.id;
  return useMemo(() => {
    const waiting = pearlDoc()?.waiting ?? null;
    if (!waiting) return { waiting: null, fresh: false };
    return { waiting: waiting.by === meId ? 'mine' : 'theirs', fresh: waiting.day === today };
  }, [meId, today, lists]);
}
