// Runs the shared side of moments: rewards and stats through the kit, inbox items, feed posts. Every one is keyed.
import { link } from '@/core/nav';
import { OfflineError, db, session } from '@/core/sdk';
import { notify } from '@/core/services';
import { wordMoment } from '@/kits/word-duo-kit';
import { ME_COLL, MODULE, dailyKey, meId, noticeKey } from '../config';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import type { Moment } from '../logic/moments';
import type { DayKey, MeDoc, Rank } from '../types';

/** Background work that failed is worth a line in the console, never a broken screen. */
export function warn(what: string): (error: unknown) => void {
  return (error) => {
    if (!(error instanceof OfflineError)) console.warn(`word-anemone: ${what}`, error);
  };
}

export async function mergeMe(ringKey: string, patch: Partial<MeDoc>): Promise<void> {
  const me = session.get().me;
  if (me) await db.merge(ME_COLL, meId(ringKey, me.id), { ring: ringKey, member: me.id, ...patch });
}

/** Sets a `reported` flag on my own document. True only for the call that set it; offline it throws and waits. */
async function claimReport(ringKey: string, flag: 'finish' | 'together'): Promise<boolean> {
  const me = session.get().me;
  if (!me) return false;
  let mine = false;
  await db.update<MeDoc>(ME_COLL, meId(ringKey, me.id), (cur) => {
    mine = cur?.reported?.[flag] !== true;
    return { ...cur, ring: ringKey, member: me.id, reported: { ...cur?.reported, [flag]: true } };
  });
  return mine;
}

/**
 * Finish and together: once per member per day, on whichever visit gets through. `at` says when a day that is over was
 * played, so that a late report counts for that day and not for today.
 */
export async function reportOwed(dayKey: DayKey, owed: readonly Moment[], at?: number): Promise<void> {
  const ref = dailyKey(dayKey);
  for (const type of owed) {
    if (type === 'finish') {
      // No outcome on purpose: the kit pays a Pearl for a co-op clear, and Half Tide can be one person's work.
      if (await claimReport(ref, 'finish')) await wordMoment(MODULE, { type: 'finished', ref, mode: 'coop', at });
    } else if (type === 'together') {
      if (await claimReport(ref, 'together')) await wordMoment(MODULE, { type: 'together', ref, reason: 'anemone-high-tide', at });
    } else if (type === 'king') {
      await announceKing(dayKey);
    }
  }
}

export async function announceBloom(dayKey: DayKey): Promise<void> {
  const { me, partner } = session.get();
  await wordMoment(MODULE, { type: 'milestone', key: `bloom:${dayKey}`, feedText: copy.feedBloom, icon: '🌺', link: link(MODULE) });
  if (!me || !partner) return;
  await notify.partner({
    feature: MODULE, kind: 'info', title: copy.noteBloomTitle, body: copy.noteBloomBody(me.name),
    link: link(MODULE), key: noticeKey('bloom', dayKey, partner.id),
  });
}

export async function announceKing(dayKey: DayKey): Promise<void> {
  await wordMoment(MODULE, {
    type: 'milestone', key: `king:${dayKey}`, feedText: copy.feedKing, icon: '👑', together: true, link: link(MODULE, `/day/${dayKey}`),
  });
}

/** One item a day per reader: the same key replaces it with the higher rank. */
export async function announceRank(dayKey: DayKey, rank: Rank, words: number): Promise<void> {
  const { me, partner } = session.get();
  if (!me || !partner) return;
  const name = rankName(rank);
  await notify.partner({
    feature: MODULE, kind: 'info', title: copy.noteRankTitle(name), body: copy.noteRankBody(me.name, name, words),
    link: link(MODULE), key: noticeKey('rank', dayKey, partner.id),
  });
}

/** The items about this day that are addressed to me: I am looking at the ring, they have done their job. */
export async function clearMyNotices(dayKey: DayKey): Promise<void> {
  const me = session.get().me;
  if (me) await Promise.all((['rank', 'bloom', 'bud'] as const).map((kind) => notify.clear(noticeKey(kind, dayKey, me.id))));
}
