// Streaks: "days in a row" for anything a feature wants to count, for one member and for the couple together.
//
// Documents (collection core.streaks)
//   <memberId>.<safeId(key)>   StreakDoc — written only by that member
//   both.<safeId(key)>         StreakDoc — the days BOTH marked; either phone brings it up to date
import { useEffect, useMemo } from 'react';
import { db, useCollection, useSession } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import { day, useToday } from './clock';
import type { DayKey } from './day';
import { ownedId } from './ids';
import { emptyStreak, markStreak, normalizeStreak, syncTogether, viewStreak } from './streaks.logic';
import type { StreakState, StreakView } from './streaks.logic';
import * as who from './who';

const STREAKS = 'core.streaks';
const BOTH = 'both';

interface StreakDoc extends StreakState {
  key: string;
  member: string;
}

export interface TogetherStreakView extends StreakView {
  /** I have marked today. */
  mine: boolean;
  /** My partner has marked today. */
  theirs: boolean;
}

async function loadQuietly(coll: string): Promise<void> {
  try {
    await db.load(coll);
  } catch {
    /* offline with a cold cache: carry on with what is there */
  }
}

function stateOf(owner: string | null | undefined, key: string): StreakState {
  if (!owner) return emptyStreak();
  return normalizeStreak(db.get(STREAKS, ownedId(owner, key))?.data);
}

function sameState(a: StreakState, b: StreakState): boolean {
  return a.count === b.count && a.best === b.best && a.total === b.total && a.last === b.last && a.graceOn === b.graceOn;
}

async function write(owner: string, key: string, state: StreakState): Promise<void> {
  const data: StreakDoc = { ...state, key, member: owner };
  await db.set(STREAKS, ownedId(owner, key), data as unknown as Json);
}

/** Bring the couple's shared streak for `key` up to date from both members' recent days. */
async function reconcile(key: string): Promise<StreakState> {
  const mine = stateOf(who.meOrNull()?.id, key);
  const theirs = stateOf(who.partner()?.id, key);
  const stored = stateOf(BOTH, key);
  const next = syncTogether(stored, mine.recent, theirs.recent);
  if (!sameState(next, stored)) await write(BOTH, key, next);
  return next;
}

async function mark(key: string): Promise<StreakView> {
  const member = who.me();
  if (typeof key !== 'string' || !key.trim()) throw new Error('streaks.mark needs a key');
  await loadQuietly(STREAKS);
  const today = day.today();
  const current = stateOf(member.id, key);
  const next = markStreak(current, today);
  if (next !== current) await write(member.id, key, next);
  if (who.partner()) await reconcile(key);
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
    if (!loading && computed.stale && meId && partnerId) void reconcile(key).catch(() => undefined);
  }, [loading, computed.stale, meId, partnerId, key]);

  return computed.view;
}
