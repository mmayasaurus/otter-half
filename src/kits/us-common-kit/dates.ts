// Key dates store (spec 4.3). The rules are in dateRules.ts.
import { useMemo } from 'react';
import { db, newId, now, useCollection, type Doc, type Json } from '@/core/sdk';
import { useToday } from '@/core/services';
import { people, usePeople } from './ctx';
import { TOGETHER_SINCE_ID, sortKeyDates, togetherSinceDate } from './dateRules';
import { isValidDay } from './days';
import { snapshotRef } from './keepRules';
import { COLL, cached } from './platform';
import { patchProfile, useTogetherProfile } from './profile';
import { isSinceDay } from './profileRules';
import { cut, oneEmoji } from './text';
import type { KeyDate, KeyDateInput } from './types';

type KeyDateDoc = Omit<KeyDate, 'id' | 'fixed'>;
export const KEY_DATE_TITLE_MAX = 60;

const toKeyDate = (doc: Doc<KeyDateDoc>): KeyDate => ({ ...doc.data, id: doc.id });

/** Every key date by next occurrence, the together-since entry included when it is set. */
export function useKeyDates(q: { includeRemoved?: boolean } = {}): KeyDate[] {
  usePeople();
  const today = useToday();
  const [profile] = useTogetherProfile();
  const { docs } = useCollection<KeyDateDoc>(COLL.dates);
  const includeRemoved = q.includeRemoved === true;
  return useMemo(() => {
    const list = docs.filter((d) => d.data && (includeRemoved || d.data.deletedAt == null)).map(toKeyDate);
    if (profile.togetherSince) list.push(togetherSinceDate(profile.togetherSince));
    return sortKeyDates(list, today);
  }, [docs, includeRemoved, profile.togetherSince, today]);
}

/** The stored fields of a key date; an optional field given as `undefined` is removed from an existing one. */
export function keyDateFields(d: KeyDateInput): Record<string, unknown> {
  const out: Record<string, unknown> = {
    kind: d.kind, title: cut(String(d.title ?? ''), KEY_DATE_TITLE_MAX), day: d.day, yearly: d.yearly === true, who: d.who,
  };
  if ('noYear' in d) out.noYear = d.noYear ? true : null;
  if ('emoji' in d) out.emoji = d.emoji ? oneEmoji(d.emoji) : null;
  if ('from' in d) out.from = d.from ? snapshotRef(d.from) : null;
  return out;
}

const withoutNulls = (o: Record<string, unknown>): Json =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as Json;

/**
 * What differs from the date as it is stored here. A save that waits offline must not carry the fields nobody touched:
 * arriving late, it would put them back over what the partner has changed since.
 */
export function changedFields(fields: Record<string, unknown>, stored: Record<string, unknown> = {}): Record<string, unknown> {
  const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  return Object.fromEntries(Object.entries(fields).filter(([k, v]) => !same(v, stored[k])));
}

/** Create (no `id`) or patch a key date. Resolves with its id, or '' when the day or the title is unusable. */
export async function saveKeyDate(d: KeyDateInput): Promise<string> {
  const p = people();
  if (!p || !isValidDay(d.day)) return '';
  if (d.id === TOGETHER_SINCE_ID) {
    if (!isSinceDay(d.day)) return '';
    await patchProfile({ togetherSince: d.day });
    return TOGETHER_SINCE_ID;
  }
  const fields = keyDateFields(d);
  if (!fields.title) return '';
  if (d.id) {
    await cached(COLL.dates);
    const patch = changedFields(fields, db.get<Record<string, unknown>>(COLL.dates, d.id)?.data);
    if (Object.keys(patch).length) await db.merge(COLL.dates, d.id, patch as { [key: string]: Json });
    return d.id;
  }
  const id = newId();
  await db.set(COLL.dates, id, withoutNulls({ ...fields, createdBy: p.me.id }));
  return id;
}

export async function removeKeyDate(id: string): Promise<void> {
  if (!people()) return;
  if (id === TOGETHER_SINCE_ID) await patchProfile({ togetherSince: null });
  else if (db.get(COLL.dates, id)) await db.merge(COLL.dates, id, { deletedAt: now() });
}

export async function restoreKeyDate(id: string): Promise<void> {
  if (!people() || !db.get(COLL.dates, id)) return;
  await db.merge(COLL.dates, id, { deletedAt: null });
}
