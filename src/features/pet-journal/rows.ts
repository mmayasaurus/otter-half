// Documents to rows. The author of a document is always taken from the server's record, never from its body.
import { db } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { ROUNDS, REPLIES, parseSetId } from './logic/rounds';
import { SHOWN, pagesOf } from './logic/show';
import type { Page, PageKind, PageRow, Reply, ReplyKind, ReplyRow, SetRow, ShownPage, ShownRow, TideSet } from './types';

const KINDS: readonly PageKind[] = ['prompt', 'free', 'one', 'rinse'];
const REPLY_KINDS: readonly ReplyKind[] = ['paw', 'line', 'ask'];

// Rows are derived once per list identity, so memoised screens stay quiet when nothing changed.
const cache = new WeakMap<object, unknown[]>();
export function rowsOf<T, R>(docs: readonly Doc<T>[], make: (doc: Doc<T>) => R | null): R[] {
  const hit = cache.get(docs);
  if (hit) return hit as R[];
  const rows = docs.map(make).filter((r): r is NonNullable<typeof r> => r !== null) as R[];
  cache.set(docs, rows);
  return rows;
}
const isPageLike = (d: { kind?: unknown; day?: unknown } | null): boolean => Boolean(d) && KINDS.includes(d?.kind as PageKind) && typeof d?.day === 'string';

export const toPage = (d: Doc<Page>): PageRow | null =>
  isPageLike(d.data) && typeof d.data.at === 'number' ? { ...d.data, tags: d.data.tags ?? [], id: d.id, pending: d.pending } : null;
export const toShown = (d: Doc<ShownPage>): ShownRow | null =>
  isPageLike(d.data) && typeof d.data.shownAt === 'number' ? { ...d.data, by: d.createdBy, id: d.id, pending: d.pending } : null;
export const toReply = (d: Doc<Reply>): ReplyRow | null =>
  d.data && typeof d.data.target === 'string' && REPLY_KINDS.includes(d.data.kind) ? { ...d.data, from: d.createdBy, id: d.id } : null;

export function toSet(d: Doc<TideSet>): SetRow | null {
  const id = parseSetId(d.id);
  if (!id || id.member !== d.createdBy) return null;
  const base = { id: d.id, round: id.round, by: d.createdBy, pending: d.pending };
  if (d.locked || d.data === null) return { ...base, mode: 'sealed', at: d.createdAt, open: false, locked: true, set: null };
  if (!Array.isArray(d.data.things) || d.data.things.length !== 3 || typeof d.data.at !== 'number') return null;
  return { ...base, mode: id.own ? 'own' : 'sealed', at: d.data.at, open: !d.private, locked: false, set: d.data };
}

export const byNewest = <T extends { at: number; id: string }>(rows: readonly T[]): T[] => [...rows].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));

export const listPages = (month: string): PageRow[] => rowsOf(db.list<Page>(pagesOf(month)), toPage);
export const listShown = (): ShownRow[] => rowsOf(db.list<ShownPage>(SHOWN), toShown);
export const listReplies = (): ReplyRow[] => rowsOf(db.list<Reply>(REPLIES), toReply);
export const listSets = (): SetRow[] => rowsOf(db.list<TideSet>(ROUNDS), toSet);

export interface Sets { mine: SetRow[]; theirs: SetRow[] }
/** Newest round first. Should one round hold both a sealed and a private set of mine, the sealed one is shown. */
export function splitSets(rows: readonly SetRow[], me: string): Sets {
  const sorted = [...rows].sort((a, b) => (a.round < b.round ? 1 : a.round > b.round ? -1 : a.mode === 'own' ? 1 : -1));
  const mine = sorted.filter((r) => r.by === me);
  return { mine: mine.filter((r, i) => mine[i - 1]?.round !== r.round), theirs: sorted.filter((r) => r.by !== me) };
}
