// Warmth: the gentle day, the meter's numbers, and spending (spec 4.2).
import { useMemo } from 'react';
import { db, now, useSession } from '@/core/sdk';
import { day, useToday as useDayKey } from '@/core/services';
import { COLL, COVE } from './constants';
import { CoveError } from './errors';
import { useEngine, useLists, useMinute } from './hooks';
import { monthOf } from './logic/dates';
import { clampWarmth } from './logic/warmthMath';
import { crew, crewOrNull, ensureCove, entriesOn, memberOf, mineOf, patchMine } from './store';
import type { LocalDay, MemberId, MemberState, ServerTime, WarmthView } from './types';

/** Is this member's Low Tide on for that day? A passed end date switches it off without a write. */
export function lowTideOn(m: Pick<MemberState, 'lowTide'>, on: LocalDay): boolean {
  const lt = m.lowTide;
  return lt?.on === true && (!lt.until || on <= lt.until);
}
/** My Sheltering, shared or not. */
export function shelteringNow(me: MemberId, at: ServerTime): boolean {
  return (memberOf(me).shelter?.until ?? 0) > at || (mineOf(me).shelter?.until ?? 0) > at;
}
/** Own phone only: never exposed for the partner. */
export function isGentleDay(me: MemberId, d: LocalDay, at: ServerTime): boolean {
  return lowTideOn(memberOf(me), d) || shelteringNow(me, at) || mineOf(me).gentle?.day === d;
}

/** Marks today as a gentle day for me (private). `pet-checkin` calls it after a choppy or foggy check-in. */
export async function markGentleDay(): Promise<void> {
  await ensureCove();
  await patchMine({ gentle: { day: day.today() } });
}

export function useWarmth(memberId?: MemberId): WarmthView {
  useEngine();
  const today = useDayKey();
  const minute = useMinute();
  const lists = useLists([COLL.members, COLL.mine, COLL.care(monthOf(today))]);
  const meId = useSession().me?.id;
  return useMemo(() => {
    const id = memberId ?? meId;
    const mine = id !== undefined && id === meId;
    return {
      now: id ? clampWarmth(memberOf(id).warmth) : 0,
      bank: COVE.warmthBank,
      gentleDay: mine && crewOrNull() !== null && isGentleDay(id, today, now()),
      gainedToday: mine ? entriesOn(today).filter((e) => e.by === id).reduce((sum, e) => sum + e.warmth, 0) : 0,
    };
    // `lists` and `minute` are the change signals for the cache reads above
  }, [memberId, meId, today, lists, minute]);
}

/**
 * Take Warmth out of my bank. Resolves false when there is not enough (nothing is taken). Needs the server:
 * rejects with OfflineError.
 */
export async function spendWarmth(amount: number, reason: string): Promise<boolean> {
  if (!Number.isInteger(amount) || amount <= 0) throw new CoveError('invalid', 'spendWarmth needs a whole amount above 0');
  await ensureCove();
  const { me } = crew();
  let paid = false;
  class NotEnough extends Error {}
  try {
    await db.update<MemberState>(COLL.members, me.id, (cur) => {
      const have = clampWarmth(cur?.warmth);
      if (have < amount) throw new NotEnough();
      return { ...cur, warmth: have - amount, lastSpend: { amount, reason: String(reason).slice(0, 80), at: now() } };
    });
    paid = true;
  } catch (error) {
    if (!(error instanceof NotEnough)) throw error;
  }
  return paid;
}
