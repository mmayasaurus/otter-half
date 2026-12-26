// Keepsakes — pure rules (spec 4.5). The store in keepsakes.ts is a thin shell over these.
import { isLeap, isValidDay, parse } from './days';
import { keepsakeId } from './ids';
import { cut, oneEmoji } from './text';
import type { KeepInput, Keepsake, KeepsakeQuery, LocalDay, MemberId, UsRef } from './types';

export type KeepsakeDoc = Omit<Keepsake, 'id'>;

export const KEEP_TITLE_MAX = 80;
export const KEEP_BODY_MAX = 500;
export const KEEP_SIDE_MAX = 140;
export const KEEP_PHOTOS_MAX = 6;
export const REMOVED_KEEP_DAYS = 30;

export type KeepPlan =
  | { ok: false; reason: 'heavy' | 'invalid' }
  | { ok: true; id: string; write?: KeepsakeDoc; patch?: Record<string, unknown> };

export function snapshotRef(ref: UsRef): UsRef {
  const out: UsRef = { module: String(ref.module), kind: String(ref.kind), id: String(ref.id), title: cut(String(ref.title ?? ''), 120) };
  if (ref.emoji) out.emoji = oneEmoji(ref.emoji);
  return out;
}

/** Why a keep must be refused, or null. Fails closed: heavy things never reach the scrapbook. */
export function keepRefusal(k: KeepInput): 'heavy' | 'invalid' | null {
  if (!k || !k.source || !k.source.module || !k.source.kind || k.source.id == null || k.source.id === '') return 'invalid';
  if (k.heavy === true) return 'heavy';
  if (k.source.module === 'us-raft-check') return 'heavy';
  if (k.source.kind === 'talk-later') return 'heavy';
  if (k.kind === 'answer' && (k.depth == null || k.depth >= 3)) return 'heavy';
  if (typeof k.title !== 'string' || !k.title.trim()) return 'invalid';
  if (!isValidDay(k.day)) return 'invalid';
  return null;
}

function cleanSides(sides: KeepInput['sides']): Record<MemberId, string> | undefined {
  if (!sides) return undefined;
  const out: Record<MemberId, string> = {};
  for (const [member, line] of Object.entries(sides)) {
    const text = typeof line === 'string' ? cut(line, KEEP_SIDE_MAX) : '';
    if (text) out[member] = text;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Decide what keep() writes.
 * - first keep → `write` (the whole document, at = `at`). By hand it also clears `deletedAt`: the partner may have
 *   removed this one and my phone not know yet. An auto keep leaves such a removal alone.
 * - keeping again → `patch` (merge of the provided fields except `at`; a manual keep also clears deletedAt)
 * - an auto keep of something that already exists, removed or not → neither (nothing is touched)
 */
export function planKeep(existing: KeepsakeDoc | undefined | null, input: KeepInput, opts: { auto?: boolean; at: number }): KeepPlan {
  const reason = keepRefusal(input);
  if (reason) return { ok: false, reason };
  const id = keepsakeId(input.source);
  if (existing && opts.auto) return { ok: true, id };

  const fields: Record<string, unknown> = {
    day: input.day, kind: input.kind, title: cut(input.title, KEEP_TITLE_MAX), by: input.by, source: snapshotRef(input.source),
  };
  if (input.body !== undefined) fields.body = cut(input.body, KEEP_BODY_MAX) || null;
  if (input.photos !== undefined) fields.photos = input.photos.filter((p) => typeof p === 'string' && p).slice(0, KEEP_PHOTOS_MAX);
  const sides = cleanSides(input.sides);
  if (sides) fields.sides = sides;
  if (input.hidden !== undefined) fields.hidden = input.hidden ? true : null;

  if (existing) return { ok: true, id, patch: { ...fields, deletedAt: null } };

  const write: Record<string, unknown> = { ...fields, at: opts.at };
  for (const key of Object.keys(write)) if (write[key] === null) delete write[key];
  if (!opts.auto) write.deletedAt = null; // merged, so the server drops the field
  return { ok: true, id, write: write as unknown as KeepsakeDoc };
}

/** The default stream: not removed, not hidden (unless asked), filtered, newest day first, then limited. */
export function queryKeepsakes(all: Keepsake[], q: KeepsakeQuery = {}): Keepsake[] {
  const kinds = q.kinds && q.kinds.length ? new Set(q.kinds) : null;
  const out = all
    .filter((k) => k.deletedAt == null)
    .filter((k) => q.includeHidden || !k.hidden)
    .filter((k) => !kinds || kinds.has(k.kind))
    .filter((k) => (!q.from || k.day >= q.from) && (!q.to || k.day <= q.to))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at));
  return q.limit != null && q.limit >= 0 ? out.slice(0, q.limit) : out;
}

/** Keepsakes from this calendar day in earlier years, most recent year first. 29 Feb echoes on 28 Feb in non-leap years. */
export function onThisDay(all: Keepsake[], today: LocalDay): Keepsake[] {
  const t = parse(today);
  if (!t) return [];
  const leapEcho = t.m === 2 && t.d === 28 && !isLeap(t.y);
  return all
    .filter((k) => k.deletedAt == null && !k.hidden)
    .filter((k) => {
      const d = parse(k.day);
      if (!d || d.y >= t.y) return false;
      return (d.m === t.m && d.d === t.d) || (leapEcho && d.m === 2 && d.d === 29);
    })
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at));
}

/** Ids of rows removed more than 30 days ago (housekeeping deletes them for real). */
export function longRemovedIds(rows: Array<{ id: string; data: { deletedAt?: number } | null }>, nowMs: number): string[] {
  return rows.filter((r) => r.data?.deletedAt != null && nowMs - r.data.deletedAt > REMOVED_KEEP_DAYS * 86_400_000).map((r) => r.id);
}
