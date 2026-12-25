// Streaks: "days in a row" for anything a feature wants to count, for one member and for the couple together.
//
// Documents (collection core.streaks)
//   <memberId>.<safeId(key)>   StreakDoc — written only by that member
//   both.<safeId(key)>         StreakDoc — the days BOTH marked; either phone brings it up to date
import { useEffect, useMemo } from 'react';
import { ConflictError, OfflineError, db, useCollection, useSession } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import { day, useToday } from './clock';
import type { DayKey } from './day';
import { ownedId } from './ids';
import { loadQuietly } from './load';
import { emptyStreak, markStreak, normalizeStreak, syncTogether, viewStreak } from './streaks.logic';
import type { StreakState, StreakView } from './streaks.logic';
import * as who from './who';

const STREAKS = 'core.streaks';
const BOTH = 'both';

interface StreakDoc extends StreakState {
  key: string;
  member: string;
  /** Days marked before this phone had read the document; folded into the state by the next mark. */
  days?: Record<DayKey, 1>;
}

export interface TogetherStreakView extends StreakView {
  /** I have marked today. */
  mine: boolean;
  /** My partner has marked today. */
  theirs: boolean;
}

function stateOf(owner: string | null | undefined, key: string): StreakState {
  if (!owner) return emptyStreak();
  return normalizeStreak(db.get(STREAKS, ownedId(owner, key))?.data);
}

function sameState(a: StreakState, b: StreakState): boolean {
  return a.count === b.count && a.best === b.best && a.total === b.total && a.last === b.last && a.graceOn === b.graceOn;
}

/** Bring the couple's shared streak for `key` up to date from both members' recent days. */
async function reconcile(key: string): Promise<void> {
  const mine = stateOf(who.meOrNull()?.id, key);
  const theirs = stateOf(who.partner()?.id, key);
  const id = ownedId(BOTH, key);
  const doc = db.get(STREAKS, id);
  const stored = normalizeStreak(doc?.data);
  const next = syncTogether(stored, mine.recent, theirs.recent);
  if (sameState(next, stored)) return;
  const data: StreakDoc = { ...next, key, member: BOTH };
  try {
    // Guarded by the revision: both phones often do this in the same moment, and a phone that has not read the
    // shared document yet must not replace it.
    await db.set(STREAKS, id, data as unknown as Json, { ifRev: doc?.rev ?? 0 });
  } catch (error) {
    // The other phone was faster, or there is no connection. Nothing is lost: every view derives the shared
    // count from both members' days, and the next mark or view writes it down.
    if (!(error instanceof ConflictError) && !(error instanceof OfflineError)) throw error;
  }
}

function reconcileSoon(key: string): void {
  reconcile(key).catch((error: unknown) => console.warn('[streaks] could not store the shared streak', error));
}

async function mark(key: string): Promise<StreakView> {
  const member = who.me();
  if (typeof key !== 'string' || !key.trim()) throw new Error('streaks.mark needs a key');
  await loadQuietly(STREAKS);
  const today = day.today();
  const id = ownedId(member.id, key);
  const doc = db.get(STREAKS, id);
  const current = normalizeStreak(doc?.data);
  const next = markStreak(current, today);
  if (next !== current) {
    if (doc && doc.rev > 0) {
      const data: StreakDoc = { ...next, key, member: member.id };
      await db.set(STREAKS, id, data as unknown as Json);
    } else {
      // Never confirmed by the server: either the first mark ever, or this phone has not read the document yet
      // (new phone, no connection). Add only the day, so an existing streak is continued and never replaced.
      await db.merge(STREAKS, id, { key, member: member.id, days: { [today]: 1 } });
    }
  }
  if (who.partner()) reconcileSoon(key);
  return viewStreak(next, today);
}

function togetherView(together: StreakState, mine: StreakState, theirs: StreakState, today: DayKey): TogetherStreakView {
  return {
    ...viewStreak(together, today),
    mine: mine.last !== null && mine.last >= today,
    theirs: theirs.last !== null && theirs.last >= today,
  };
}

export const streaks = {
  /**
   * Mark today for the signed-in member. Idempotent per local day; works offline. A single missed day does not
   * break the streak. Resolves with the streak as it now stands.
   */
  mark,
  /** A member's streak as this phone knows it right now (default: me). */
  get(key: string, memberId?: string): StreakView {
    return viewStreak(stateOf(memberId ?? who.meOrNull()?.id, key), day.today());
  },
  /** The couple's shared streak (days both marked) as this phone knows it right now. */
  together(key: string): TogetherStreakView {
    const mine = stateOf(who.meOrNull()?.id, key);
    const theirs = stateOf(who.partner()?.id, key);
    return togetherView(syncTogether(stateOf(BOTH, key), mine.recent, theirs.recent), mine, theirs, day.today());
  },
};

function find(docs: Doc<StreakDoc>[], owner: string | null | undefined, key: string): StreakState {
  if (!owner) return emptyStreak();
  const id = ownedId(owner, key);
  return normalizeStreak(docs.find((doc) => doc.id === id)?.data);
}

/** A member's streak for `key`, live (default: mine). Re-renders when the day changes. */
export function useStreak(key: string, memberId?: string): StreakView {
  const meId = useSession().me?.id ?? null;
  const today = useToday();
  const { docs } = useCollection<StreakDoc>(STREAKS);
  const owner = memberId ?? meId;
  return useMemo(() => viewStreak(find(docs, owner, key), today), [docs, owner, key, today]);
}

/** The couple's shared streak for `key`: days on which both partners marked. */
export function useTogetherStreak(key: string): TogetherStreakView {
  const session = useSession();
  const today = useToday();
  const { docs, loading } = useCollection<StreakDoc>(STREAKS);
  const meId = session.me?.id ?? null;
  const partnerId = session.partner?.id ?? null;

  const computed = useMemo(() => {
    const mine = find(docs, meId, key);
    const theirs = find(docs, partnerId, key);
    const stored = find(docs, BOTH, key);
    const together = syncTogether(stored, mine.recent, theirs.recent);
    return { view: togetherView(together, mine, theirs, today), stale: !sameState(together, stored) };
  }, [docs, meId, partnerId, key, today]);

  // The shared document lags behind when both marked in the same moment; whichever phone notices writes it.
  useEffect(() => {
    if (!loading && computed.stale && meId && partnerId) reconcileSoon(key);
  }, [loading, computed.stale, meId, partnerId, key]);

  return computed.view;
}
