// Collections, seats and every write recipe of the module (spec section 5).
import { useMemo } from 'react';
import { ConflictError, blobs, db, newId, now, useCollection, useDoc, useMembers } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';
import { activity, notify, rewards, stats } from '@/core/services';
import { link } from '@/core/nav';
import { formatDay } from '@/core/ui';
import { newSeed, recordOutcome, rewardMoment, submitCoopRecord } from '@/kits/arcade-kit';
import { CAPTION_MAX, MAX_ACTIVE, NOTE_MAX, TITLE_MAX, pieces } from './content';
import { SCENE_TITLES } from './scenes/titles';
import { planFinish, readBoardDocs, resolveBoard } from './logic/board';
import type { Board } from './logic/board';
import { edgeCount } from './logic/cut';
import type { DropWrite } from './logic/drop';
import { finishText, soloShells } from './logic/finish';
import { chooseGrid, sourceSize } from './logic/grid';
import { FEATURE, RULES_VERSION } from './types';
import type { ClockDoc, DraftDoc, NoteDoc, OwedShells, PictureSource, PieceCount, PuzzleDoc, Seat, SeenDoc, VisitDoc, WrapId } from './types';

export const PUZZLES = `${FEATURE}.puzzles`;
export const NOTES = `${FEATURE}.notes`;
export const DRAFTS = `${FEATURE}.drafts`;
export const CLOCKS = `${FEATURE}.clocks`;
export const SEEN = `${FEATURE}.seen`;
export const VISITS = `${FEATURE}.visits`;
export const LIVE = `${FEATURE}.live`;
export const boardOf = (id: string): string => `${FEATURE}.b.${id}`;
export const perSeat = (id: string, seat: Seat): string => `${id}.${seat}`;
export const draftId = (seat: Seat): string => `gift-${seat}`;

const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;
/** A side effect that must never break the moment it belongs to. */
const quietly = (work: Promise<unknown>): void => {
  void work.catch(() => undefined);
};

// ---------------------------------------------------------------- seats

export interface Seats {
  me: Member;
  partner: Member | null;
  mySeat: Seat;
  theirSeat: Seat;
  /** Who sits on a seat; null until they have joined. */
  at: (seat: Seat) => Member | null;
}

export function seatsOf(members: readonly Member[]): Seats {
  const [me, partner = null] = members;
  const mySeat: Seat = partner && (partner.joinedAt < me.joinedAt || (partner.joinedAt === me.joinedAt && partner.id < me.id)) ? 1 : 0;
  const theirSeat: Seat = mySeat === 0 ? 1 : 0;
  return { me, partner, mySeat, theirSeat, at: (seat) => (seat === mySeat ? me : partner) };
}

export function useSeats(): Seats {
  const members = useMembers();
  return useMemo(() => seatsOf(members), [members]);
}

// ---------------------------------------------------------------- reading

export type Puzzle = Doc<PuzzleDoc>;

const valid = (doc: Puzzle): boolean => {
  const d = doc.data;
  return !!d && typeof d === 'object' && !!d.source && !!d.crop && d.cols > 0 && d.rows > 0 && (d.status === 'active' || d.status === 'done');
};

/** Every puzzle, newest first. */
export function usePuzzles(): { active: Puzzle[]; done: Puzzle[]; loading: boolean } {
  const { docs, loading } = useCollection<PuzzleDoc>(PUZZLES);
  return useMemo(() => {
    const all = docs.filter(valid).reverse();
    return {
      active: all.filter((d) => d.data.status === 'active'),
      done: all.filter((d) => d.data.status === 'done').sort((a, b) => (b.data.doneAt ?? 0) - (a.data.doneAt ?? 0)),
      loading,
    };
  }, [docs, loading]);
}

export function usePuzzle(id: string): { puzzle: Puzzle | undefined; loading: boolean } {
  const { doc, loading } = useDoc<PuzzleDoc>(PUZZLES, id);
  return { puzzle: doc && valid(doc) ? doc : undefined, loading };
}

/** Progress without the cut's geometry: joined pieces and tallies. */
export function useProgress(puzzle: Puzzle): Board {
  const { docs } = useCollection(boardOf(puzzle.id));
  const { cols, rows } = puzzle.data;
  return useMemo(() => {
    const n = cols * rows;
    const { links, anchors } = readBoardDocs({ n, e: edgeCount(cols, rows) }, docs);
    return resolveBoard({ cols, rows, n }, new Int16Array(n * 2), links, anchors);
  }, [docs, cols, rows]);
}

export const useNote = (id: string): NoteDoc | undefined => useDoc<NoteDoc>(NOTES, id).data;
export const useDraft = (seat: Seat): { data: DraftDoc | undefined; loading: boolean } => useDoc<DraftDoc>(DRAFTS, draftId(seat));

/** A surprise the member on this seat may not see yet. */
export const isHidden = (p: PuzzleDoc, seat: Seat): boolean => !!p.gift && p.gift.to === seat && p.status !== 'done';

export function titleOf(puzzle: Puzzle, seats: Seats): string {
  const { data } = puzzle;
  if (isHidden(data, seats.mySeat)) return `A surprise from ${seats.at(data.by)?.name ?? 'your partner'}`;
  if (data.title) return data.title;
  return data.source.kind === 'scene' ? SCENE_TITLES[data.source.sceneId] ?? 'Mosaic' : `Mosaic · ${formatDay(puzzle.createdAt)}`;
}

export const countOf = (p: Pick<PuzzleDoc, 'cols' | 'rows'>): number => p.cols * p.rows;

// ---------------------------------------------------------------- creating

export interface NewPuzzle {
  /** A puzzle about to be removed in favour of this one: it does not count towards a full table. */
  replaces?: string;
  source: PictureSource;
  count: PieceCount;
  title: string;
  stopwatch?: boolean;
  /** The seed the preview was cut with, so what you saw is what you get. */
  seed?: number;
  gift?: { wrap: WrapId; note: string };
}

export class TableFullError extends Error {}

export function puzzleDoc(input: NewPuzzle, seats: Pick<Seats, 'mySeat' | 'theirSeat'>): PuzzleDoc {
  const { w, h } = sourceSize(input.source);
  const { crop, cols, rows, ch } = chooseGrid(w, h, input.count);
  return {
    v: RULES_VERSION, title: input.title.trim().slice(0, TITLE_MAX), source: input.source, crop, cols, rows, ch,
    seed: Number(input.seed ?? newSeed()), by: seats.mySeat, status: 'active', stopwatch: !input.gift && !!input.stopwatch,
    ...(input.gift ? { gift: { to: seats.theirSeat, wrap: input.gift.wrap, helper: false } } : {}),
  };
}

export async function createPuzzle(input: NewPuzzle, seats: Seats): Promise<string> {
  const active = db.list<PuzzleDoc>(PUZZLES).filter((d) => valid(d) && d.data.status === 'active' && d.id !== input.replaces).length;
  if (active >= MAX_ACTIVE) throw new TableFullError('The table is full');
  const id = newId();
  const doc = puzzleDoc(input, seats);
  const n = countOf(doc);
  if (input.gift) {
    await db.batch([
      { op: 'set', coll: PUZZLES, id, data: json(doc) },
      { op: 'set', coll: NOTES, id, data: { text: input.gift.note.trim().slice(0, NOTE_MAX), by: seats.mySeat } },
      { op: 'del', coll: DRAFTS, id: draftId(seats.mySeat) },
    ]);
  } else await db.set(PUZZLES, id, json(doc));
  if (seats.partner) {
    quietly(notify.partner(input.gift
      ? {
        feature: FEATURE, kind: 'gift', title: `${seats.me.name} left you a surprise mosaic`,
        body: `${pieces(n)}. There's no lid to peek at.`, link: link(FEATURE, `/p/${id}`), key: giftKey(id),
      }
      : {
        feature: FEATURE, kind: 'info', title: `${seats.me.name} tipped out a new mosaic`,
        body: `${pieces(n)} on the table.`, link: link(FEATURE, `/p/${id}`), key: newKey(id),
      }));
  }
  return id;
}

export const giftKey = (id: string): string => `${FEATURE}:gift:${id}`;
export const newKey = (id: string): string => `${FEATURE}:new:${id}`;
export const doneKey = (id: string): string => `${FEATURE}:done:${id}`;

export const saveDraft = (seat: Seat, draft: DraftDoc): Promise<unknown> => db.set(DRAFTS, draftId(seat), json(draft), { private: true });
export const dropDraft = (seat: Seat): Promise<unknown> => db.del(DRAFTS, draftId(seat));

/** Removes a photo this module uploaded, unless some puzzle still uses it. */
export function releaseBlob(source: PictureSource | undefined, exceptPuzzle?: string): void {
  if (source?.kind !== 'photo' || !source.owned) return;
  const used = db.list<PuzzleDoc>(PUZZLES).some((d) => d.id !== exceptPuzzle && d.data?.source?.kind === 'photo' && d.data.source.blobId === source.blobId);
  if (!used) quietly(blobs.remove(source.blobId));
}

// ---------------------------------------------------------------- playing

export const writeDrop = (id: string, writes: readonly DropWrite[]): Promise<void> =>
  db.batch(writes.map((w): BatchOp => ({ op: 'set', coll: boardOf(id), id: w.id, data: json(w.doc) })));

export const openGift = (id: string, gift: NonNullable<PuzzleDoc['gift']>): void => {
  if (!gift.openedAt) quietly(db.merge(PUZZLES, id, { gift: { openedAt: now() } }));
};
export const setHelper = (id: string, helper: boolean): Promise<unknown> => db.merge(PUZZLES, id, { gift: { helper } });
export const setCaption = (id: string, caption: string): Promise<unknown> =>
  db.merge(PUZZLES, id, { caption: caption.trim().slice(0, CAPTION_MAX) });
/** Finishes this phone could not draw (the picture or the memory is missing): the gallery shows them as they are. */
export const undrawable = new Set<string>();

/** I have seen the finish; `owed` are my Shells for it, paid by payOwed() as soon as the server is there. */
export const markSeen = (id: string, seat: Seat, owed?: OwedShells): void =>
  quietly(db.set(SEEN, perSeat(id, seat), json({ at: now(), owed } satisfies SeenDoc)));
/** Rejects when the server is out of reach. Paying twice is harmless: both grants carry a key. */
export async function payOwed(id: string, seat: Seat, owed: OwedShells): Promise<void> {
  await db.load(PUZZLES);
  const puzzle = db.get<PuzzleDoc>(PUZZLES, id);
  if (puzzle && valid(puzzle)) {
    if (owed === 'gift') await rewardMoment('gift.solved', { gameId: FEATURE, key: id });
    else await rewards.grant({ feature: FEATURE, reason: 'Finished a mosaic', shells: soloShells(countOf(puzzle.data)), key: doneKey(id) });
  }
  await db.merge(SEEN, perSeat(id, seat), { owed: null });
}
export const markVisit = (id: string, seat: Seat): void => quietly(db.set(VISITS, perSeat(id, seat), { t: now() } satisfies VisitDoc));
export const addTime = (id: string, seat: Seat, ms: number): void => {
  if (ms >= 1) quietly(db.inc(CLOCKS, perSeat(id, seat), 'ms', Math.round(ms)));
};
const clockOf = (id: string, seat: Seat): number => db.get<ClockDoc>(CLOCKS, perSeat(id, seat))?.data?.ms ?? 0;

// ---------------------------------------------------------------- finishing

const TRIES = 5;

export interface FinishContext {
  seats: Seats;
  /** Is the partner on this board right now? Then they need no notice. */
  partnerHere: boolean;
}

/** Finishes sent without an answer (`OfflineError`): the server may have them, and then the rest is still owed. */
const unanswered = new Map<string, number>();
export const finishOwed = (id: string): boolean => unanswered.has(id);

/**
 * active → done, exactly once per puzzle (spec 4.7). Resolves true on the one phone whose write went through; rejects
 * with OfflineError when the server is out of reach, so the caller can try again once it is back.
 */

export async function finishPuzzle(id: string, board: Board, ctx: FinishContext): Promise<boolean> {
  const plan = planFinish(board);
  if (!plan) return false;
  if (plan.home) await db.set(boardOf(id), plan.home.id, json(plan.home.doc));
  for (let i = 0; i < TRIES; i++) {
    const doc = db.get<PuzzleDoc>(PUZZLES, id);
    if (!doc || !valid(doc)) return false;
    if (i === 0 && doc.data.stopwatch) await db.load(CLOCKS).catch(() => undefined);
    if (doc.data.status === 'done') {
      const mine = unanswered.get(id) === doc.data.doneAt;
      unanswered.delete(id);
      if (mine) onceOnly(id, doc.data, ctx);
      return mine;
    }
    const elapsedMs = doc.data.stopwatch ? clockOf(id, 0) + clockOf(id, 1) : undefined;
    const done = { status: 'done' as const, doneAt: now(), doneBy: plan.doneBy, tally: plan.tally, ...(elapsedMs === undefined ? {} : { elapsedMs }) };
    try {
      await db.merge(PUZZLES, id, json(done), { ifRev: doc.rev });
      unanswered.delete(id);
      onceOnly(id, { ...doc.data, ...done }, ctx);
      return true;
    } catch (err) {
      if (!(err instanceof ConflictError)) {
        unanswered.set(id, done.doneAt);
        throw err;
      }
      await db.load(PUZZLES);
    }
  }
  return false;
}

/** Rewards, records, the feed and the notice: only on the phone that flipped the puzzle, each with its own key. */
function onceOnly(id: string, puzzle: PuzzleDoc, { seats, partnerHere }: FinishContext): void {
  const n = countOf(puzzle);
  const tally = puzzle.tally ?? [0, 0];
  const both = tally[0] > 0 && tally[1] > 0;
  const gift = !!puzzle.gift;
  const author = seats.at(puzzle.by)?.name ?? 'your partner';
  if (both || gift) quietly(rewardMoment('coop.milestone', { gameId: FEATURE, key: id }));
  quietly(Promise.resolve(recordOutcome({ gameId: FEATURE, kind: 'coop', key: id })));
  const finished = db.list<PuzzleDoc>(PUZZLES).filter((d) => valid(d) && d.data.status === 'done').length;
  quietly(Promise.resolve(submitCoopRecord(FEATURE, 'finished', finished, 'higher')));
  if (puzzle.stopwatch && puzzle.elapsedMs) quietly(Promise.resolve(submitCoopRecord(FEATURE, `time-${n}`, puzzle.elapsedMs, 'lower')));
  quietly(Promise.resolve(stats.record(FEATURE, { result: 'done', vs: both ? 'partner' : 'solo', mode: `p${n}`, key: id })));
  const to = link(FEATURE, `/gallery/${id}`);
  const mine = puzzle.doneBy === seats.mySeat;
  quietly(activity.post({
    feature: FEATURE, icon: '🧩', link: to, together: both || gift, key: doneKey(id),
    text: finishText({ mine, pieces: n, both, surpriseFrom: gift ? author : undefined }),
  }));
  // Whoever placed the last piece has just seen it go in.
  if (seats.partner && !partnerHere && mine) {
    quietly(notify.partner({
      feature: FEATURE, kind: 'info', link: to, key: doneKey(id),
      title: gift && puzzle.by === seats.theirSeat ? `${seats.me.name} finished your surprise` : 'Your mosaic is finished',
      body: `${pieces(n)}, all in one place.`,
    }));
  }
}

// ---------------------------------------------------------------- removing

const BATCH = 100;

/** Takes a puzzle off both phones: its documents, its board and, if it was ours and unused, its photo. */
export async function removePuzzle(id: string): Promise<void> {
  const doc = db.get<PuzzleDoc>(PUZZLES, id);
  const coll = boardOf(id);
  await db.load(coll).catch(() => undefined);
  const ops: BatchOp[] = [{ op: 'del', coll: PUZZLES, id }];
  if (doc?.data.gift) ops.push({ op: 'del', coll: NOTES, id });
  for (const seat of [0, 1] as const) {
    for (const c of [CLOCKS, SEEN, VISITS]) if (db.get(c, perSeat(id, seat))) ops.push({ op: 'del', coll: c, id: perSeat(id, seat) });
  }
  for (const d of db.list(coll)) ops.push({ op: 'del', coll, id: d.id });
  releaseBlob(doc?.data.source, id);
  for (const key of [newKey(id), giftKey(id), doneKey(id)]) quietly(Promise.resolve(notify.clear(key)));
  for (let i = 0; i < ops.length; i += BATCH) await db.batch(ops.slice(i, i + BATCH));
}
