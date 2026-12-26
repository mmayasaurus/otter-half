// Every read and write of the module, apart from once-only settling (settle.ts) and live extras (live.ts).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, newId, now, useCollection, useDoc, useMe, usePartner, useSpace, type Doc, type Member } from '@/core/sdk';
import { notify, stats } from '@/core/services';
import { packCells, tryUnpackCells } from '@/kits/arcade-board-kit';
import { ribbonName, type RibbonId } from '../content/copy';
import { PUZZLES, puzzleById, type PackPuzzle } from '../content/pack';
import { cluesOf } from '../logic/clues';
import { GAME_ID, GIFTS_WAITING_MAX, GIFT_SIZE, NOTE_MAX, OPEN_BOARDS_MAX, REPLY_MAX, SAVE_DEBOUNCE_MS, TITLE_MAX } from '../logic/constants';
import { seatOf, type CellPatch, type Seat } from '../logic/shared';
import type { Given, Grade } from '../logic/solver';
import { unwrapPayload, wrapPayload, type GiftPayload } from '../logic/wrap';
import {
  C, LEDGER_ID, boardDone, boardId, boardLabel, boardNoteKey, boardSize, giftNoteKey, giftPuzzle, solveId, workId,
  type BoardDoc, type BoardMode, type BoardSource, type DraftDoc, type GiftDoc, type LedgerDoc, type SolveDoc, type WorkDoc, type WorkKey,
} from './model';
import { noteSave, readStash, whileClosing } from './stash';

export class Unchanged extends Error {}

/** Compare-and-set that writes nothing when `fn` returns null. True only on the phone whose call made the change. */
export async function updateIf<T>(coll: string, id: string, fn: (cur: T | undefined) => T | null): Promise<boolean> {
  try {
    await db.update<T>(coll, id, (cur) => {
      const next = fn(cur);
      if (next === null) throw new Unchanged();
      return next;
    });
    return true;
  } catch (error) {
    if (error instanceof Unchanged) return false;
    throw error;
  }
}

/** For writes that wait for the server: offline is a normal answer (settling tries again later), the rest is a bug. */
export function later(promise: Promise<unknown>): void {
  promise.catch((error: unknown) => {
    if (!(error instanceof OfflineError || error instanceof ConflictError)) console.error(`[${GAME_ID}]`, error);
  });
}

// ---------------------------------------------------------------- people

export interface People { me: Member; partner: Member | null; seat: Seat; partnerName: string }
export function usePeople(): People {
  const me = useMe();
  const partner = usePartner();
  const { members } = useSpace();
  return useMemo(() => ({ me, partner, seat: seatOf(members, me.id), partnerName: partner?.name ?? 'your partner' }), [me, partner, members]);
}

// ---------------------------------------------------------------- private work

export function useWork(key: WorkKey | null): { doc: WorkDoc | undefined; loading: boolean } {
  const me = useMe();
  const { data, loading } = useDoc<WorkDoc>(C.work, key && workId(me.id, key));
  return { doc: data, loading };
}

export function useAllWork(): ReadonlyMap<string, WorkDoc> {
  const me = useMe();
  const { docs } = useCollection<WorkDoc>(C.work);
  return useMemo(() => new Map(docs.filter((d) => d.data && d.id.startsWith(`${me.id}.`)).map((d) => [d.data.key, d.data])), [docs, me.id]);
}

export function useWorkLoading(): boolean {
  return useCollection<WorkDoc>(C.work).loading;
}

export function saveWork(memberId: string, doc: WorkDoc): void {
  const id = workId(memberId, doc.key);
  noteSave({ coll: C.work, id, data: doc });
  later(db.set<WorkDoc>(C.work, id, doc, { private: true }));
}
export function dropWork(memberId: string, key: WorkKey): void {
  const id = workId(memberId, key);
  noteSave(null);
  if (db.get(C.work, id)) later(db.del(C.work, id));
}

/**
 * Saves the first change at once and then at most every two seconds, and whatever is left when the screen closes or
 * the app is put away.
 * `save(null)` forgets anything that is still waiting.
 */
export function useDebouncedSave<T>(write: (value: T) => void): { save: (value: T | null) => void; flush: () => void } {
  const latest = useRef(write);
  useEffect(() => { latest.current = write; });
  const waiting = useRef<{ value: T } | null>(null);
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    const job = waiting.current;
    waiting.current = null;
    if (job) latest.current(job.value);
  }, []);
  const save = useCallback((value: T | null) => {
    waiting.current = value === null ? null : { value };
    if (value === null || pause.current) return;
    const turn = (): void => {
      pause.current = waiting.current ? setTimeout(turn, SAVE_DEBOUNCE_MS) : null;
      flush();
    };
    turn();
  }, [flush]);
  useEffect(() => {
    const leave = (): void => whileClosing(flush);
    const hidden = (): void => { if (document.visibilityState === 'hidden') leave(); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leave);
      if (pause.current) clearTimeout(pause.current);
      pause.current = null;
      flush();
    };
  }, [flush]);
  return { save, flush };
}

/** True once strokes left behind by a page that was closed in a hurry are back in place. Screens wait for it. */
export function useRescue(memberId: string): boolean {
  const [ready, setReady] = useState(() => !readStash(memberId));
  useEffect(() => {
    const left = ready ? null : readStash(memberId);
    if (left) later(db.set(left.coll, left.id, left.data, { private: true }));
    noteSave(null);
    setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return ready;
}

// ---------------------------------------------------------------- solves

export interface Solves {
  mine: ReadonlyMap<string, SolveDoc>; theirs: ReadonlyMap<string, SolveDoc>; us: ReadonlyMap<string, SolveDoc>;
  /** Uncovered by me, alone or together. */
  has: (puzzleId: string) => boolean;
  /** Mine to look at. */
  count: number;
}
export function useSolves(): Solves {
  const { me } = usePeople();
  const { docs } = useCollection<SolveDoc>(C.solves);
  return useMemo(() => {
    const mine = new Map<string, SolveDoc>();
    const theirs = new Map<string, SolveDoc>();
    const us = new Map<string, SolveDoc>();
    for (const { data } of docs) {
      if (!data || !puzzleById(data.puzzle)) continue;
      (data.by === 'us' ? us : data.by === me.id ? mine : theirs).set(data.puzzle, data);
    }
    const has = (id: string): boolean => mine.has(id) || us.has(id);
    return { mine, theirs, us, has, count: PUZZLES.filter((p) => has(p.id)).length };
  }, [docs, me.id]);
}

/** My next picture: the rest of this page first, then the pages after it, then from the start of the book. */
export function nextPuzzle(has: (id: string) => boolean, after?: PackPuzzle): PackPuzzle | undefined {
  const open = PUZZLES.filter((p) => p.id !== after?.id && !has(p.id));
  if (!after) return open[0];
  const from = PUZZLES.indexOf(after);
  return open.find((p) => p.page === after.page && PUZZLES.indexOf(p) > from)
    ?? open.find((p) => p.page === after.page) ?? open.find((p) => PUZZLES.indexOf(p) > from) ?? open[0];
}

export function useLedger(): LedgerDoc | undefined {
  return useDoc<LedgerDoc>(C.ledger, LEDGER_ID).data;
}

// ---------------------------------------------------------------- shared boards

export type BoardRow = Doc<BoardDoc>;
const readable = (d: BoardRow): boolean => !!d.data?.source && typeof d.data.size === 'number';

export function useBoards(): { open: BoardRow[]; done: BoardRow[]; loading: boolean } {
  const { docs, loading } = useCollection<BoardDoc>(C.boards);
  return useMemo(() => {
    const all = docs.filter(readable);
    return {
      loading,
      open: all.filter((d) => !boardDone(d.data)).sort((a, b) => b.updatedAt - a.updatedAt),
      done: all.filter((d) => boardDone(d.data)),
    };
  }, [docs, loading]);
}
export function useBoard(id: string): { board: BoardRow | undefined; loading: boolean } {
  const { doc, loading } = useDoc<BoardDoc>(C.boards, id);
  return { board: doc && readable(doc) ? doc : undefined, loading };
}

export const rowsHolder = (b: BoardDoc, seat: Seat): 'rows' | 'cols' => ((b.rowsSeat ?? 0) === seat ? 'rows' : 'cols');

/** Opens the board for this source, or joins the one that is already there. Null when four are open already. */
export function openBoard(
  people: People, source: BoardSource, size: number, mode: BoardMode, iReadRows = true,
): { id: string; created: boolean } | null {
  const id = boardId(mode, source);
  const existing = db.get<BoardDoc>(C.boards, id);
  if (existing) return { id, created: false };
  if (db.list<BoardDoc>(C.boards).filter((d) => readable(d) && !boardDone(d.data)).length >= OPEN_BOARDS_MAX) return null;
  const rowsSeat: Seat = iReadRows ? people.seat : people.seat === 0 ? 1 : 0;
  const header: Partial<BoardDoc> = {
    v: 1, mode, source, size, startedBy: people.me.id, startedAt: now(), status: 'open',
    ...(mode === 'split' ? { rowsSeat } : {}),
  };
  later(db.merge<BoardDoc>(C.boards, id, header));
  const split = mode === 'split';
  later(notify.partner({
    feature: GAME_ID, kind: 'nudge', key: boardNoteKey(id), link: link(GAME_ID, `/board/${id}`),
    title: split ? `${people.me.name} set up Half the Clues` : `${people.me.name} started a sketch for two`,
    body: split ? `You hold the ${iReadRows ? 'columns' : 'rows'}.` : `${boardLabel({ source })} · ${boardSize({ size })}. Trace whenever you like.`,
  }));
  return { id, created: true };
}

export function writeCells(id: string, cells: CellPatch): void {
  if (Object.keys(cells).length) later(db.merge<{ cells: CellPatch }>(C.boards, id, { cells }));
}

export function smoothBoard(id: string): void {
  later(db.del(C.boards, id));
  later(notify.clear(boardNoteKey(id)));
}

// ---------------------------------------------------------------- gifts

export type GiftRow = Doc<GiftDoc>;
export function useGifts(): { waiting: GiftRow[]; sent: GiftRow[]; solved: GiftRow[]; loading: boolean } {
  const { me } = usePeople();
  const { docs, loading } = useCollection<GiftDoc>(C.gifts);
  return useMemo(() => {
    const all = docs.filter((d) => d.data?.clues);
    const wrapped = all.filter((d) => d.data.status === 'wrapped');
    return {
      loading, waiting: wrapped.filter((d) => d.data.to === me.id), sent: wrapped.filter((d) => d.data.from === me.id),
      solved: all.filter((d) => d.data.status === 'solved'),
    };
  }, [docs, loading, me.id]);
}
export function useGift(id: string): { gift: GiftRow | undefined; loading: boolean } {
  const { doc, loading } = useDoc<GiftDoc>(C.gifts, id);
  return { gift: doc?.data?.clues ? doc : undefined, loading };
}

/** Only call this for the author, or once the picture is solved. */
export function openGift(id: string, g: GiftDoc): GiftPayload | null {
  const puzzle = giftPuzzle(id, g);
  return puzzle ? unwrapPayload(g.wrapped, puzzle.mask) : null;
}

export const EMPTY_DRAFT: DraftDoc = { inks: packCells(new Uint8Array(GIFT_SIZE * GIFT_SIZE), 3), givens: [], title: '', note: '', ribbon: 'kelp', updatedAt: 0 };
export const draftInks = (d: DraftDoc): Uint8Array =>
  tryUnpackCells(d.inks, 3, GIFT_SIZE * GIFT_SIZE)?.map((v) => (v > 6 ? 1 : v)) ?? new Uint8Array(GIFT_SIZE * GIFT_SIZE);
export const packInks = (inks: Uint8Array): string => packCells(inks, 3);
export const inksToMask = (inks: Uint8Array): Uint8Array => inks.map((v) => (v ? 1 : 0));

export function useDraft(): { draft: DraftDoc | undefined; loading: boolean } {
  const me = useMe();
  const { data, loading } = useDoc<DraftDoc>(C.drafts, me.id);
  return { draft: data, loading };
}
export function saveDraft(memberId: string, draft: DraftDoc): void {
  const { prompt, ...rest } = draft;
  const data: DraftDoc = { ...rest, ...(prompt ? { prompt } : {}), updatedAt: now() };
  noteSave({ coll: C.drafts, id: memberId, data });
  later(db.set<DraftDoc>(C.drafts, memberId, data, { private: true }));
}
export function dropDraft(memberId: string): void {
  noteSave(null);
  if (db.get(C.drafts, memberId)) later(db.del(C.drafts, memberId));
}

export function sendGift(people: People, draft: DraftDoc, grade: Grade): string | null {
  const { me, partner } = people;
  if (!partner) return null;
  const waiting = db.list<GiftDoc>(C.gifts).filter((d) => d.data?.from === me.id && d.data.status === 'wrapped').length;
  if (waiting >= GIFTS_WAITING_MAX) return null;
  const inks = draftInks(draft);
  const mask = inksToMask(inks);
  const id = newId();
  const payload: GiftPayload = {
    t: draft.title.trim().slice(0, TITLE_MAX), n: draft.note.trim().slice(0, NOTE_MAX), c: packInks(inks),
    ...(draft.prompt ? { p: draft.prompt } : {}),
  };
  later(db.set<GiftDoc>(C.gifts, id, {
    v: 1, from: me.id, to: partner.id, size: GIFT_SIZE, clues: cluesOf(mask, GIFT_SIZE), givens: draft.givens as Given[], grade,
    ribbon: draft.ribbon, wrapped: wrapPayload(payload, mask), status: 'wrapped', sentAt: now(),
  }));
  dropDraft(me.id);
  later(notify.partner({
    feature: GAME_ID, kind: 'gift', key: giftNoteKey(id), link: link(GAME_ID, `/gift/${id}`),
    title: `${me.name} left a sketch in the sand for you`, body: `Tied with ${ribbonName(draft.ribbon as RibbonId)} · 10×10, ${grade}.`,
  }));
  later(stats.record(GAME_ID, { result: 'done', mode: 'gift-drawn', key: `gift-drawn:${id}` }));
  return id;
}

/** Fails harmlessly when the partner solved it a moment ago. */
export async function takeBack(gift: GiftRow): Promise<'ok' | 'solved' | 'offline'> {
  try {
    await db.del(C.gifts, gift.id, { ifRev: gift.rev });
  } catch (error) {
    if (error instanceof ConflictError) return 'solved';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
  later(notify.clear(giftNoteKey(gift.id)));
  return 'ok';
}

export function sendReply(people: People, gift: GiftRow, title: string, text: string): void {
  const reply = text.trim().slice(0, REPLY_MAX);
  if (!reply) return;
  later(db.merge<GiftDoc>(C.gifts, gift.id, { reply }));
  later(notify.partner({
    feature: GAME_ID, kind: 'info', key: `${GAME_ID}:gift-solved:${gift.id}`, link: link(GAME_ID, `/gallery/g-${gift.id}`),
    title: `${people.me.name} uncovered “${title}”`, body: reply,
  }));
}

export { solveId };
