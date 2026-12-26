// This module's own documents (spec 5.2): line documents, private drafts, small flags and bound books.
import { useMemo } from 'react';
import { ConflictError, OfflineError, connection, db, now, useCollection, useDoc } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { giveStamp, removeKeepsake, removeStamp } from '@/kits/party-play-kit';
import { COLL, FLUSH_WAIT_MS, ID } from './config';
import { authored, lineId, linesByTurn } from './logic/book';
import type { LineMap } from './logic/book';
import { clip, countChars } from './logic/text';
import type { BookDoc, Claim, DraftDoc, LineDoc, MemberId, MetaDoc, Pick3, StampKind, Yarn } from './logic/types';
import { isMyTurn, playLine, yarnNow } from './store';

const json = (x: unknown): Json => x as Json;

// ---- reading ------------------------------------------------------------------------------------------------

export function useLines(matchId: string): LineMap {
  const { docs } = useCollection<LineDoc>(COLL.lines);
  return useMemo(() => linesByTurn(docs.flatMap((d) => (isLine(d.data) ? [d.data] : [])), matchId), [docs, matchId]);
}
const isLine = (x: LineDoc | null | undefined): x is LineDoc => Boolean(x && typeof x.m === 'string' && typeof x.t === 'number');
export const linesNow = (matchId: string): LineMap => linesByTurn(db.list<LineDoc>(COLL.lines).flatMap((d) => (isLine(d.data) ? [d.data] : [])), matchId);

export const useMeta = (matchId: string): MetaDoc | undefined => useDoc<MetaDoc>(COLL.meta, matchId).data;
export function useMetas(): ReadonlyMap<string, MetaDoc> {
  const { docs } = useCollection<MetaDoc>(COLL.meta);
  return useMemo(() => new Map(docs.flatMap((d) => (d.data ? [[d.id, d.data] as const] : []))), [docs]);
}

export interface Bound { id: string; book: BookDoc; confirmed: boolean }
/** A write that crossed a removal can leave a scrap behind; only a whole book is a book. */
const isBook = (x: BookDoc | null | undefined): x is BookDoc => Boolean(x && x.v === 1 && typeof x.title === 'string' && Array.isArray(x.pages));
export function useBooks(): { loading: boolean; books: Bound[] } {
  const { docs, loading } = useCollection<BookDoc>(COLL.books);
  return useMemo(() => ({
    loading: loading && docs.length === 0,
    books: docs.flatMap((d) => (isBook(d.data) ? [{ id: d.id, book: d.data, confirmed: d.rev > 0 }] : []))
      .sort((a, b) => b.book.boundAt - a.book.boundAt || (a.id < b.id ? -1 : 1)),
  }), [docs, loading]);
}
export function useBook(id: string): { loading: boolean; book: BookDoc | undefined } {
  const { data, loading } = useDoc<BookDoc>(COLL.books, id);
  return { loading, book: isBook(data) ? data : undefined };
}

// ---- sending a line (spec 4.4) ----------------------------------------------------------------------------------

/** 'taken': the turn was already written, perhaps on my other device. 'refused': nothing went out, the text is a draft again. */
export type SendOutcome = 'done' | 'offline' | 'taken' | 'refused';
const jobs = new Map<string, Promise<SendOutcome>>();
const draftId = (matchId: string, me: MemberId): string => `${matchId}.${me}`;

export const isSending = (matchId: string, t: number): boolean => jobs.has(lineId(matchId, t));

/**
 * Line first, turn second: the story text must be on the server before the pen changes hands. Called again without a
 * line, it picks up a send that was cut short.
 */
export function sendLine(yarn: Yarn, me: MemberId, line?: { text: string; claim: Claim }): Promise<SendOutcome> {
  const id = lineId(yarn.id, yarn.state.n + 1);
  const going = jobs.get(id);
  if (going) return going;
  const job = send(yarn, me, line).finally(() => jobs.delete(id));
  jobs.set(id, job);
  return job;
}

const flushed = (ms: number): Promise<boolean> => new Promise((resolve) => {
  const timer = setTimeout(() => resolve(false), ms);
  db.flush().then(() => { clearTimeout(timer); resolve(true); }, () => { clearTimeout(timer); resolve(false); });
});

async function send(yarn: Yarn, me: MemberId, line?: { text: string; claim: Claim }): Promise<SendOutcome> {
  const t = yarn.state.n + 1;
  const id = lineId(yarn.id, t);
  if (!connection.get().online) return 'offline';
  if ((yarnNow(yarn.id)?.state.n ?? 0) >= t) return 'taken';
  if (line && !db.get(COLL.lines, id)) {
    const doc: LineDoc = { m: yarn.id, t, by: me, text: line.text, claim: line.claim, at: now() };
    await db.set(COLL.lines, id, json(doc));
  }
  const doc = db.get<LineDoc>(COLL.lines, id)?.data;
  if (!doc || !await flushed(FLUSH_WAIT_MS)) return 'offline';
  const played = await playLine(yarn.id, doc.claim, countChars(doc.text ?? '--'));
  if (played.ok) {
    await dropDraft(yarn.id, me);
    return 'done';
  }
  // Look at the match, not at the message.
  const current = yarnNow(yarn.id);
  if (current && current.state.n >= t) return 'taken';
  if (played.reason === 'offline' || !connection.get().online) return 'offline';
  if (current && isMyTurn(current, me)) await saveDraft(yarn.id, me, { t, text: doc.text ?? '', claim: doc.claim });
  await db.del(COLL.lines, id);
  return 'refused';
}

// ---- drafts, lifting, flags -----------------------------------------------------------------------------------------

export const useDraftDoc = (matchId: string, me: MemberId): { loading: boolean; draft: DraftDoc | undefined } => {
  const { data, loading } = useDoc<DraftDoc>(COLL.drafts, draftId(matchId, me));
  return { loading, draft: data ?? undefined };
};
export async function saveDraft(matchId: string, me: MemberId, draft: DraftDoc): Promise<void> {
  await db.set(COLL.drafts, draftId(matchId, me), json(draft), { private: true });
}
export async function dropDraft(matchId: string, me: MemberId): Promise<void> {
  if (db.get(COLL.drafts, draftId(matchId, me))) await db.del(COLL.drafts, draftId(matchId, me));
}

export async function liftLine(matchId: string, t: number): Promise<void> {
  // A merge treats null as "remove the key", so the lifted line is written whole.
  const id = lineId(matchId, t);
  const doc = db.get<LineDoc>(COLL.lines, id)?.data;
  if (doc && doc.text !== null) await db.set(COLL.lines, id, json({ ...doc, text: null, lifted: now() }));
}
export const keepQuiet = (matchId: string) => db.merge(COLL.meta, matchId, { quiet: true });
export const letDrift = (matchId: string) => db.merge(COLL.meta, matchId, { drifted: now() });
export const pickTitle = (matchId: string, me: MemberId, pick: Pick3) => db.merge(COLL.meta, matchId, { picks: { [me]: pick } });

// ---- books ---------------------------------------------------------------------------------------------------------------

/** Exactly one phone wins; the other finds the same book. */
export async function putBook(id: string, book: BookDoc): Promise<'bound' | 'offline'> {
  try {
    await db.set(COLL.books, id, json(book), { ifRev: 0 });
    return 'bound';
  } catch (err) {
    if (err instanceof ConflictError) return 'bound';
    if (err instanceof OfflineError) return 'offline';
    throw err;
  }
}

/** The flag keeps the finished match hidden; without it the yarn would come back and ask for a title. */
export async function removeBook(id: string): Promise<void> {
  await db.batch([
    { op: 'merge', coll: COLL.meta, id, patch: { drifted: now() } },
    { op: 'del', coll: COLL.books, id },
  ]);
  await removeKeepsake(`k.${id}`);
}

export async function markPaid(id: string, me: MemberId): Promise<void> {
  if (isBook(db.get<BookDoc>(COLL.books, id)?.data)) await db.merge(COLL.books, id, { paid: { [me]: true } });
}

export async function stampLine(id: string, book: BookDoc, me: MemberId, to: MemberId, turn: number, kind: StampKind): Promise<void> {
  const text = book.pages.find((p) => p.turn === turn)?.text ?? book.title;
  await giveStamp(to, kind, { moduleId: ID, label: clip(text, 60), roundKey: id, quiet: book.quiet });
  await db.merge(COLL.books, id, { stamps: { [me]: { turn, kind } } });
}
export async function takeStampBack(id: string, me: MemberId): Promise<void> {
  await removeStamp(id);
  await db.merge(COLL.books, id, { stamps: { [me]: null } });
}

/** A lift made while the other phone was binding still counts: take the page out, or the book if nothing is left. */
async function honourLift(id: string, turn: number): Promise<void> {
  const book = db.get<BookDoc>(COLL.books, id)?.data;
  if (!isBook(book) || !book.pages.some((p) => p.turn === turn)) return;
  if (authored(book.pages).every((p) => p.turn === turn)) { await removeBook(id); return; }
  await db.update<BookDoc>(COLL.books, id, (cur) => {
    if (!cur) throw new ConflictError(); // taken off the shelf meanwhile
    return { ...cur, pages: cur.pages.filter((p) => p.turn !== turn) };
  });
}

/** Once a book stands (or a yarn is gone) my loose lines and my draft have done their job. */
export async function clearLoose(matchId: string, me: MemberId, bound: boolean): Promise<void> {
  const mine = db.list<LineDoc>(COLL.lines).filter((d) => isLine(d.data) && d.data.m === matchId && d.data.by === me);
  if (bound) for (const d of mine) if (d.data.text === null) await honourLift(matchId, d.data.t);
  const ops: BatchOp[] = mine.map((d) => ({ op: 'del', coll: COLL.lines, id: d.id }));
  if (db.get(COLL.drafts, draftId(matchId, me))) ops.push({ op: 'del', coll: COLL.drafts, id: draftId(matchId, me) });
  if (ops.length) await db.batch(ops);
}
