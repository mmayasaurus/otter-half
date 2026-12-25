// Notes, delivery times, crash recovery and the private "you wrapped this" marks (spec 4.8). Pure.
import type { ItemId, OwnedItem } from '@/kits/pet-goods-kit';
import {
  DAY_MS, GIFT_AT_MAX_DAYS, GIFT_AT_MIN_MIN, MINUTE_MS, NOTE_MAX, PENDING_GRACE_MS, PENDING_STALE_MS, WRAPPED_KEEP_DAYS, WRAPPED_SHOW_DAYS,
} from './constants';
import { daysBetween } from './days';
import type { DeliverChoice, LocalDay, PendingWrap, WrappedMarks } from './types';

/** One tidy line of at most 140 characters (counted as people count them), or undefined when nothing is left. */
export function cleanNote(text: string): string | undefined {
  const line = text.replace(/\s+/g, ' ').trim();
  return Array.from(line).slice(0, NOTE_MAX).join('').trim() || undefined;
}

export const noteLength = (text: string): number => Array.from(text).length;

/** What the field may hold while typing: a 141st character is not accepted. */
export const clipNote = (text: string): string => Array.from(text).slice(0, NOTE_MAX).join('');

export function validateDeliverAt(at: number, now: number): 'ok' | 'early' | 'late' {
  const ahead = at - now;
  if (!Number.isFinite(at) || ahead < GIFT_AT_MIN_MIN * MINUTE_MS) return 'early';
  return ahead > GIFT_AT_MAX_DAYS * DAY_MS ? 'late' : 'ok';
}

export type PendingStep =
  | { step: 'none' }
  /** too young to judge: another of my devices may be busy with it */
  | { step: 'wait'; ms: number }
  | { step: 'send'; ownedId: string; deliver: DeliverChoice }
  /** the parcel did go out; only the private mark is missing */
  | { step: 'finish' }
  /** nothing was bought */
  | { step: 'clear' };

/** What to do with a gift that was interrupted between paying and sending. Never leads to a second parcel. */
export function nextPendingStep(record: PendingWrap | null, stash: readonly OwnedItem[], now: number): PendingStep {
  if (!record) return { step: 'none' };
  const age = now - record.startedAt;
  if (age < PENDING_GRACE_MS) return { step: 'wait', ms: PENDING_GRACE_MS - Math.max(0, age) };
  const found = record.ownedId !== undefined
    ? stash.find((o) => o.id === record.ownedId)
    : stash.find((o) => o.itemId === record.itemId && (o.variant ?? '') === (record.variant ?? '') && o.acquiredAt >= record.startedAt);
  if (found) {
    const { deliver } = record;
    const stale = typeof deliver === 'object' && validateDeliverAt(deliver.at, now) === 'early';
    return { step: 'send', ownedId: found.id, deliver: stale ? 'now' : deliver };
  }
  if (record.ownedId !== undefined) return { step: 'finish' };
  return age > PENDING_STALE_MS ? { step: 'clear' } : { step: 'wait', ms: PENDING_STALE_MS - age + 1 };
}

export function pruneMarks(marks: WrappedMarks, today: LocalDay): WrappedMarks {
  return Object.fromEntries(Object.entries(marks).filter(([, m]) => daysBetween(m.day, today) <= WRAPPED_KEEP_DAYS));
}

export interface PartnerRow { itemId: ItemId; wrappedOn?: LocalDay }

/** The partner's live wishes, then what I wrapped from their list lately. A wish that is live again wins. */
export function partnerRows(live: readonly ItemId[], marks: WrappedMarks, today: LocalDay): PartnerRow[] {
  const wrapped = Object.entries(marks)
    .filter(([id, m]) => m.wish && !live.includes(id) && daysBetween(m.day, today) <= WRAPPED_SHOW_DAYS)
    .sort(([a, x], [b, y]) => (x.day < y.day ? 1 : x.day > y.day ? -1 : a < b ? -1 : 1));
  return [...live.map((itemId) => ({ itemId })), ...wrapped.map(([itemId, m]) => ({ itemId, wrappedOn: m.day }))];
}
