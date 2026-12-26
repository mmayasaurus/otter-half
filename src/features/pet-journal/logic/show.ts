// Everything that makes a page visible to a partner, or invisible again (spec 4.6). Pure: plans, never writes.
// A private page is never revealed. Showing it writes a COPY with a strict list of fields, because a copy can vanish.
import type { BatchOp, Json } from '@/core/sdk';
import type { MemberId, Page, PageRow, ReplyRow, ShownPage, ShownRow } from '../types';
import { REPLIES, ROUNDS, foldReplies } from './rounds';
import { monthOf } from './weeks';

export const SHOWN = 'pet-journal.shown';
export const pagesOf = (month: string): string => `pet-journal.pages.${month}`;
export const pagesFor = (p: Pick<Page, 'day'>): string => pagesOf(monthOf(p.day));

export const pageKey = (id: string): string => `pet-journal:page:${id}`;
export const replyKey = (target: string): string => `pet-journal:reply:${target}`;
export const answerKey = (target: string): string => `pet-journal:answer:${target}`;
export const tidesKey = (round: string): string => `pet-journal:tides:${round}`;
export const keysOfPage = (id: string): string[] => [pageKey(id), replyKey(id), answerKey(id)];

const asJson = (v: unknown): Json => v as Json;
/** A row of the store is the document plus what the SDK knows about it. */
export function bare(p: Page | PageRow): Page {
  const { id: _id, pending: _pending, ...page } = p as PageRow;
  return page;
}
/** Every write to a page says "private" again: a merge that finds no document creates one, and it must not be shared. */
const setPage = (p: Page, id: string): BatchOp => ({ op: 'set', coll: pagesFor(p), id, data: asJson(bare(p)), opts: { private: true } });

/** The whitelist. Tags, the time of day, the care entry, kept replies and edits stay on my side. */
export function buildShown(p: Page, _id: string, by: MemberId, now: number): ShownPage {
  return {
    v: 1, by, kind: p.kind, day: p.day,
    ...(p.promptId ? { promptId: p.promptId } : {}),
    ...(p.ask ? { ask: p.ask } : {}),
    ...(p.lines ? { lines: [...p.lines] } : {}),
    ...(p.title ? { title: p.title } : {}),
    ...(p.body ? { body: p.body } : {}),
    shownAt: now,
  };
}
export function planShow(p: Page, id: string, by: MemberId, now: number): BatchOp[] {
  return [
    { op: 'set', coll: SHOWN, id, data: asJson(buildShown(p, id, by, now)) },
    { op: 'merge', coll: pagesFor(p), id, patch: { shownAt: now }, opts: { private: true } },
  ];
}
/** The new text of a page. While it is shown, the copy follows in the same batch. */
export function planEdit(next: Page, id: string, by: MemberId): BatchOp[] {
  return [
    setPage(next, id),
    ...(next.shownAt ? [{ op: 'set', coll: SHOWN, id, data: asJson(buildShown(next, id, by, next.shownAt)) } satisfies BatchOp] : []),
  ];
}
const delReplies = (id: string, replies: readonly ReplyRow[]): BatchOp[] =>
  replies.filter((r) => r.target === id).map((r) => ({ op: 'del', coll: REPLIES, id: r.id }));

export function planTakeBack(p: Page, id: string, replies: readonly ReplyRow[]): BatchOp[] {
  const kept = foldReplies(p.kept, replies.filter((r) => r.target === id));
  return [
    { op: 'merge', coll: pagesFor(p), id, patch: { shownAt: null, ...(kept.length ? { kept: asJson(kept) } : {}) }, opts: { private: true } },
    { op: 'del', coll: SHOWN, id },
    ...delReplies(id, replies),
  ];
}
export function planDelete(p: Page, id: string, replies: readonly ReplyRow[]): BatchOp[] {
  return [
    { op: 'del', coll: pagesFor(p), id },
    ...(p.shownAt ? [{ op: 'del', coll: SHOWN, id } satisfies BatchOp] : []),
    ...delReplies(id, replies),
  ];
}

/** Two of my devices, or a copy and its page, may arrive a moment apart: nothing this young is judged. */
export const RECONCILE_AGE_MS = 2 * 60 * 1000;

/**
 * Repairs what an interrupted device left behind. It only ever removes visibility: it deletes, and it sets pages
 * back to private. The caller has loaded the month of every shown copy of mine.
 */
export function reconcile(i: { me: MemberId; pages: readonly PageRow[]; shown: readonly ShownRow[]; replies: readonly ReplyRow[]; openSets: readonly string[]; now: number }): { ops: BatchOp[]; clear: string[] } {
  const ops: BatchOp[] = [];
  const clear: string[] = [];
  const old = (at: number): boolean => i.now - at > RECONCILE_AGE_MS;
  const pageById = new Map(i.pages.map((p) => [p.id, p]));
  const gone = new Set<string>();
  for (const s of i.shown) {
    if (s.by !== i.me || s.pending || !old(s.shownAt)) continue;
    const page = pageById.get(s.id);
    if (page && (page.shownAt || page.pending)) continue;
    ops.push({ op: 'del', coll: SHOWN, id: s.id }, ...delReplies(s.id, i.replies));
    clear.push(...keysOfPage(s.id));
    gone.add(s.id);
  }
  const copies = new Set(i.shown.map((s) => s.id));
  for (const p of i.pages) {
    if (!p.shownAt || p.pending || copies.has(p.id) || !old(p.shownAt)) continue;
    ops.push(...planTakeBack(p, p.id, i.replies).filter((op) => !(op.op === 'del' && op.coll === SHOWN)));
    clear.push(...keysOfPage(p.id));
    gone.add(p.id);
  }
  const targets = new Set([...copies, ...i.openSets]);
  for (const r of i.replies) {
    if (gone.has(r.target) || targets.has(r.target) || !old(r.at)) continue;
    ops.push({ op: 'del', coll: REPLIES, id: r.id });
  }
  return { ops, clear };
}

/** At most three "left you a page" items a day. Counted before the write, from what I am showing already. */
export const PAGE_NOTES_PER_DAY = 3;
export const mayTellAboutPage = (shown: readonly ShownRow[], me: MemberId, id: string, isToday: (at: number) => boolean): boolean =>
  shown.filter((s) => s.by === me && s.id !== id && isToday(s.shownAt)).length < PAGE_NOTES_PER_DAY;

export { REPLIES, ROUNDS };
