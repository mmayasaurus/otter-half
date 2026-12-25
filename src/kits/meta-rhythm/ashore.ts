// Away without a reason (spec 4.8).
import { dateLabel, shortName } from '@/core/copy';
import { COLL } from './config';
import { localDay, today } from './clock';
import { addDays, dayRange, dayStartMs, diffDays } from './daykey';
import type { AwayDoc } from './docs';
import { emit } from './events';
import { clampAshoreDays, isSharedLoopKind } from './marks';
import { crew, db, serverNow } from './platform';
import type { BatchOp } from './platform';
import { port } from './ports';
import { awayDoc, start, whenLoaded, zoneOf } from './store';
import { t } from './strings';
import type { DayKey, MemberId } from './types';

const covers = (doc: AwayDoc | undefined, day: DayKey): boolean => Boolean(doc && doc.from <= day && day <= doc.until);

/** The member's current away period, judged on that member's own today. */
export function awayNow(id: MemberId): AwayDoc | null {
  const doc = awayDoc(id);
  return doc && covers(doc, localDay(id)) ? doc : null;
}
export function isAshore(memberId: MemberId): boolean {
  start();
  return awayNow(memberId) !== null;
}
/** True while either partner is ashore. */
export function sharedLoopsPaused(): boolean {
  start();
  return (crew()?.members ?? []).some((id) => awayNow(id) !== null);
}
/** For the notice glue: drop this class `app` notice for both partners while someone is ashore. */
export function shouldHoldAppNotice(kind: string): boolean {
  return isSharedLoopKind(kind) && sharedLoopsPaused();
}

/** 1..14 days from today, or null for "I'm back". */
export async function setAshore(days: number | null): Promise<void> {
  await whenLoaded();
  const c = crew();
  if (!c) return;
  const now = today();
  const before = awayDoc(c.me);
  const wasAway = covers(before, now);
  if (days === null && !wasAway) return;
  const zone = zoneOf();
  const from = days === null ? before!.from : now;
  const until = days === null ? addDays(now, -1) : addDays(now, clampAshoreDays(days) - 1);
  const ops: BatchOp[] = [
    { op: 'set', coll: COLL.away, id: c.me, data: { from, until, untilMs: dayStartMs(addDays(until, 1), zone), setAt: serverNow() } },
  ];
  const mark = (day: DayKey, on: boolean): void => {
    ops.push({ op: 'merge', coll: COLL.days, id: day, patch: { day, ashore: { [c.me]: on } } });
  };
  if (days !== null) dayRange(now, until).forEach((day) => mark(day, true));
  // Days that drop out of a shortened period. Today keeps its mark: a both-in day outranks it anyway.
  if (before && before.until > until && before.until > now) {
    dayRange(addDays(until > now ? until : now, 1), before.until).forEach((day) => mark(day, false));
  }
  await db.batch(ops);
  emit({ type: 'ashore', memberId: c.me, ashore: days !== null, ...(days === null ? {} : { until }) });

  const name = shortName(c.myName);
  if (days === null) {
    port('postFeed', {
      kind: 'rhythm.aboard',
      line: t('feed.aboard', { name }),
      predicate: t('did.aboard'),
      actors: [c.me],
      weight: 1,
      dedupeKey: `rhythm.aboard:${c.me}:${now}`,
    });
  } else if (!wasAway) {
    // A fixed date: this line is read later, on both phones.
    const date = dateLabel(until, 'short');
    port('postFeed', {
      kind: 'rhythm.ashore',
      line: t('feed.ashore', { name, date }),
      predicate: t('did.ashore', { date }),
      actors: [c.me],
      weight: 1,
      dedupeKey: `rhythm.ashore:${c.me}:${now}`,
    });
  }
}

/** Whole days left including today; for pre-filling the stepper, never shown as a countdown. */
export function ashoreLength(id: MemberId): number {
  const doc = awayNow(id);
  return doc ? diffDays(doc.until, localDay(id)) + 1 : 0;
}
