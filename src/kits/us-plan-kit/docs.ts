// Document habits: soft delete with a 30-day drawer, and keeping the text that lost when both partners edited
// the same field. Only plain optimistic writes (merge, del), so everything here works offline.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { db, now, useCollection, useDoc, useMe } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import type { EditTracked, MemberId, Removable } from './types';

const DAY_MS = 86_400_000;
const DRAWER_DAYS = 30;
const MAX_TRACKED = 2_000;
const SEEN_WINDOW_MS = DAY_MS;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// ── soft delete ──────────────────────────────────────────────────────────────

/** Drops removed documents and documents without data (locked ones, fragments of nothing). */
export function liveDocs<T extends Removable>(docs: readonly Doc<T>[]): Doc<T>[] {
  return docs.filter((d) => isRecord(d.data) && typeof (d.data as Removable).deletedAt !== 'number');
}

export async function softDelete(collection: string, id: string, by: MemberId): Promise<void> {
  await db.merge(collection, id, { deletedAt: now(), deletedBy: by });
}

export async function restore(collection: string, id: string): Promise<void> {
  await db.merge(collection, id, { deletedAt: null, deletedBy: null });
}

export interface RemovedRow<T> {
  id: string;
  data: T;
  deletedAt: number;
  deletedBy?: MemberId;
  daysLeft: number;
}

/** Internal, pure: the rows of the "Recently removed" drawer at the moment `at`, newest removal first. */
export function removedRows<T extends Removable>(docs: readonly Doc<T>[], at: number): RemovedRow<T>[] {
  const rows: RemovedRow<T>[] = [];
  for (const d of docs) {
    if (!isRecord(d.data)) continue;
    const { deletedAt, deletedBy } = d.data as Removable;
    if (typeof deletedAt !== 'number') continue;
    const age = Math.max(0, at - deletedAt);
    if (age >= DRAWER_DAYS * DAY_MS) continue;
    rows.push({
      id: d.id, data: d.data, deletedAt, daysLeft: Math.max(1, DRAWER_DAYS - Math.floor(age / DAY_MS)),
      ...(typeof deletedBy === 'string' ? { deletedBy } : {}),
    });
  }
  return rows.sort((a, b) => b.deletedAt - a.deletedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The 30-day drawer of a collection, newest removal first. */
export function useRecentlyRemoved<T extends Removable>(collection: string): RemovedRow<T>[] {
  const { docs } = useCollection<T>(collection);
  return useMemo(() => removedRows(docs, now()), [docs]);
}

/** Internal, pure: ids of rows removed longer ago than the threshold, oldest first. */
export function purgeable(docs: readonly Doc<Removable>[], at: number, olderThanDays: number, limit: number): string[] {
  return docs
    .flatMap((d) => (isRecord(d.data) && typeof d.data.deletedAt === 'number' ? [{ id: d.id, t: d.data.deletedAt }] : []))
    .filter((r) => at - r.t > olderThanDays * DAY_MS)
    .sort((a, b) => a.t - b.t)
    .slice(0, limit)
    .map((r) => r.id);
}

/** Hard-deletes long-removed rows. Call at most once per app session per collection; resolves to how many went. */
export async function purgeRemoved(
  collection: string,
  opts: { olderThanDays?: number; limit?: number } = {},
): Promise<number> {
  const { olderThanDays = 90, limit = 50 } = opts;
  const docs = await db.fetch<Removable>(collection);
  const ids = purgeable(docs, now(), olderThanDays, limit);
  await Promise.all(ids.map((id) => db.del(collection, id)));
  return ids.length;
}

// ── keeping the text that lost ───────────────────────────────────────────────

/**
 * What this writer's text was based on. Someone touching up their own words is still answering whatever they
 * answered the first time, so the earlier base stays; otherwise a second save in a row would look like a clash
 * with the partner's older, long-read text. If the partner wrote the very same words, those are the base.
 */
function baseOf(current: Record<string, unknown> | undefined, field: string, by: MemberId): string | null {
  const before = current?.[field];
  if (typeof before !== 'string') return null;
  const edits = current?.edits;
  const slots = isRecord(edits) ? edits[field] : undefined;
  const mine = isRecord(slots) ? slots[by] : undefined;
  if (!isRecord(slots) || !isRecord(mine) || mine.text !== before) return before;
  const shared = Object.entries(slots).some(([id, s]) => id !== by && isRecord(s) && s.text === before);
  return shared || typeof mine.base !== 'string' ? before : mine.base;
}

/** Pure: the merge patch `patchKeepingPrev` sends. Text over 2 000 characters is written but not tracked. */
export function editPatch(
  current: Record<string, unknown> | undefined,
  field: string,
  value: string,
  by: MemberId,
  at: number,
): Json {
  if (value.length > MAX_TRACKED) {
    return { [field]: value, edits: { [field]: null }, editsSeen: { [field]: null } };
  }
  return {
    [field]: value,
    edits: { [field]: { [by]: { text: value, base: baseOf(current, field, by), at } } },
    editsSeen: { [field]: null },
  };
}

/** Writes one short text field and remembers who wrote what, so a clash can offer the other text back. */
export async function patchKeepingPrev<T>(
  collection: string,
  id: string,
  field: keyof T & string,
  value: string,
  by: MemberId,
): Promise<void> {
  const data: unknown = db.get(collection, id)?.data;
  const current = isRecord(data) ? data : undefined;
  if (current?.[field] === value) return;
  await db.merge(collection, id, editPatch(current, field, value, by, now()));
}

/** Pure: the text that lost a clash on `field`, or null when there was none, it is settled, or a day has passed. */
export function losingEdit(
  data: EditTracked & Record<string, unknown>,
  field: string,
  at: number,
): { text: string; by: MemberId; at: number } | null {
  const cur = data[field];
  const slots = data.edits?.[field];
  if (typeof cur !== 'string' || !isRecord(slots)) return null;
  const members = Object.entries(slots).filter(([, s]) => isRecord(s) && typeof s.text === 'string');
  if (members.length !== 2) return null;
  const winners = members.filter(([, s]) => s.text === cur);
  if (winners.length !== 1) return null;
  const [, winner] = winners[0];
  const [loserId, loser] = members[0] === winners[0] ? members[1] : members[0];
  if (loser.text === winner.base) return null; // seen and replaced on purpose: an ordinary edit
  if (loser.text.trim() === '') return null;
  const seen = data.editsSeen?.[field];
  if (typeof seen === 'number' && at - seen > SEEN_WINDOW_MS) return null;
  return { text: loser.text, by: loserId, at: loser.at };
}

/** `losingEdit` live on a document, with the two ways to settle it. Starts the 24-hour window when first seen. */
export function useLosingEdit(
  collection: string,
  id: string,
  field: string,
): {
  losing: { text: string; by: MemberId; at: number; mine: boolean } | null;
  restore(): Promise<void>;
  dismiss(): Promise<void>;
} {
  const me = useMe();
  const { data } = useDoc<EditTracked & Record<string, unknown>>(collection, id);
  const losing = useMemo(() => {
    const found = isRecord(data) ? losingEdit(data, field, now()) : null;
    return found ? { ...found, mine: found.by === me.id } : null;
  }, [data, field, me.id]);

  const unseen = losing !== null && typeof data?.editsSeen?.[field] !== 'number';
  const marked = useRef('');
  useEffect(() => {
    if (!unseen || !losing) return;
    const key = JSON.stringify([collection, id, field, losing.by, losing.at]);
    if (marked.current === key) return;
    marked.current = key;
    void db.merge(collection, id, { editsSeen: { [field]: now() } });
  }, [unseen, losing, collection, id, field]);

  const text = losing?.text;
  const by = losing?.by;
  const restoreText = useCallback(async () => {
    if (text !== undefined) await patchKeepingPrev<Record<string, string>>(collection, id, field, text, me.id);
  }, [collection, id, field, text, me.id]);
  const dismiss = useCallback(async () => {
    if (by !== undefined) await db.merge(collection, id, { edits: { [field]: { [by]: null } } });
  }, [collection, id, field, by]);
  return { losing, restore: restoreText, dismiss };
}
