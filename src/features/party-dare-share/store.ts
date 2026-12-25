// Drafts, signals and extras (spec 5.1), and everything that happens to a game around its rules: sending a card,
// ending, settling, finishing and tidying up.
import { useEffect, useMemo } from 'react';
import { ApiError, OfflineError, blobs, db, now, useCollection, useConnection, useDoc, useMe, type Doc } from '@/core/sdk';
import { finishPlay, giveStamp } from '@/kits/party-play-kit';
import { MAX_ACTIVE, MESSAGES, game, type DoneMove } from './game';
import { actions, rowsNow, useKitChores, type ActionResult } from './matchApi';
import { PLAIN, memory } from './memory';
import type { Draft, DsMatch, Extra, Row, Signal, StampId } from './model';
import { countLine, housekeepingPlan, isWrapped, lobbyLists, rewardTier, settlePlan } from './view';

export const MODULE = 'party-dare-share';
export const DRAFTS = `${MODULE}.drafts`;
export const SIGNALS = `${MODULE}.signals`;
export const EXTRAS = `${MODULE}.extras`;

export const COPY = {
  wrapped: 'This game was wrapped up. On to the next.',
  wrong: 'Something went sideways. Give it another go.',
  full: 'Three games on the go. Wrap one up to start another.',
  photoOffline: 'Photos need a connection. Try again in a bit, or tap Did it and tell them about it.',
} as const;

const toMap = <T,>(docs: readonly Doc<T>[]): Map<string, T> =>
  new Map(docs.filter((d) => !d.locked && d.data).map((d) => [d.id, d.data]));

export function useSignals(): Map<string, Signal> {
  const { docs } = useCollection<Signal>(SIGNALS);
  return useMemo(() => toMap(docs), [docs]);
}
export function useExtras(): Map<string, Extra> {
  const { docs } = useCollection<Extra>(EXTRAS);
  return useMemo(() => toMap(docs), [docs]);
}

// ---- the card in my hand ----------------------------------------------------------------------------------------

/** `game`: a match id, or 'new' for a game that does not exist yet. */
export const draftId = (gameId: string, me: string): string => `${gameId}.${me}`;
export function useDraft(id: string): { draft: Draft | undefined; loading: boolean } {
  const { data, loading } = useDoc<Draft>(DRAFTS, id);
  return { draft: data, loading: loading && data === undefined };
}
export const draftNow = (id: string): Draft | undefined => db.get<Draft>(DRAFTS, id)?.data;

/** Always the whole document: a pass leaves nothing behind, not even here. */
export const putDraft = (id: string, draft: Draft): Promise<unknown> => db.set(DRAFTS, id, draft, { private: true });

/** Change the draft only while it still holds the card the change is about. */
export function editDraft(id: string, card: Pick<Draft, 'cardId' | 'turn'>, change: (d: Draft) => Draft): Promise<unknown> {
  const held = draftNow(id);
  return held && held.cardId === card.cardId && held.turn === card.turn ? putDraft(id, change(held)) : Promise.resolve();
}

export async function dropDraft(id: string): Promise<void> {
  if (db.get(DRAFTS, id)) await db.del(DRAFTS, id);
}

/** A photo that was uploaded for a card which is not going to be played after all. */
export function forgetPhoto(draft: Draft | undefined): void {
  if (draft?.ready?.blobId) void blobs.remove(draft.ready.blobId).catch(() => undefined);
}

// ---- sending a card ---------------------------------------------------------------------------------------------

export type Sent =
  | { is: 'sent'; id: string; n: number }
  /** Kept in the draft; it goes out with the next connection. */
  | { is: 'waiting'; id: string }
  /** The draft is gone: the game went on, or ended, without this card. */
  | { is: 'dropped'; id: string; say?: string }
  /** The card stays in hand. */
  | { is: 'kept'; id: string; say: string };

const sending = new Set<string>();
const withoutReady = ({ ready: _gone, ...rest }: Draft): Draft => rest;

async function play(id: string, move: DoneMove): Promise<ActionResult> {
  const first = await actions.play(id, move);
  if (first.ok || first.reason !== 'conflict') return first;
  await db.load(game.collection).catch(() => undefined);
  return db.get<Signal>(SIGNALS, id)?.data?.wrap ? { ok: false, reason: 'finished', message: MESSAGES.over } : actions.play(id, move);
}

/**
 * Plays the composed card of a draft. A game that does not exist yet is created first; from then on the draft
 * lives under the game's own id, so whatever happens next the card is where the retry looks for it. Null when the
 * same draft is already on its way.
 */
export async function sendCard(gameId: string | null, me: string): Promise<Sent | null> {
  let key = draftId(gameId ?? 'new', me);
  const draft = draftNow(key);
  const move = draft?.ready;
  if (!draft || !move || sending.has(key)) return null;
  const lock = key;
  sending.add(lock);
  try {
    let id = gameId;
    if (id === null) {
      const signals = toMap(db.list<Signal>(SIGNALS));
      if (lobbyLists(rowsNow(me), signals).active >= MAX_ACTIVE) {
        await putDraft(key, withoutReady(draft));
        return { is: 'kept', id: '', say: COPY.full };
      }
      const made = await actions.create({ vs: 'partner', first: 'me', config: draft.pending?.config ?? PLAIN });
      if (!made.ok) return fail(made, key, '', draft);
      id = made.id;
      const { pending: _gone, ...held } = draft;
      key = draftId(id, me);
      await putDraft(key, held);
      await dropDraft(draftId('new', me));
    }
    if (db.get<Signal>(SIGNALS, id)?.data?.wrap) {
      forgetPhoto(draft);
      await dropDraft(key);
      return { is: 'dropped', id, say: COPY.wrapped };
    }
    const done = await play(id, move);
    if (!done.ok) return await fail(done, key, id, draft);
    if (draft.bottle) memory.signed.set(id, draft.turn);
    memory.sent.set(id, draft.turn);
    await dropDraft(key);
    return { is: 'sent', id, n: draft.turn };
  } finally {
    sending.delete(lock);
  }
}

async function fail(res: Extract<ActionResult, { ok: false }>, key: string, id: string, draft: Draft): Promise<Sent> {
  switch (res.reason) {
    case 'offline':
      return { is: 'waiting', id };
    case 'illegal':
      await putDraft(key, withoutReady(draft));
      return { is: 'kept', id, say: res.message };
    case 'not-your-turn': // another phone of mine was quicker
    case 'missing':
      await dropDraft(key);
      return { is: 'dropped', id };
    case 'finished':
      forgetPhoto(draft);
      await dropDraft(key);
      return { is: 'dropped', id, say: COPY.wrapped };
    default:
      return { is: 'kept', id, say: COPY.wrong };
  }
}

/** Uploads one dare photo. */
export async function uploadPhoto(file: File): Promise<{ ok: true; blobId: string } | { ok: false; say: string }> {
  try {
    return { ok: true, blobId: (await blobs.upload(file, { maxEdge: 1600 })).id };
  } catch (err) {
    if (err instanceof OfflineError) return { ok: false, say: COPY.photoOffline };
    return { ok: false, say: err instanceof ApiError || err instanceof Error ? 'That photo would not go. Try another one, or tap Did it.' : COPY.wrong };
  }
}

// ---- ending -----------------------------------------------------------------------------------------------------

/** "That's enough": over for both of us at once, whoever is to move, with or without a connection. */
export async function wrapGame(row: Row): Promise<void> {
  const { id, match, mySeat } = row;
  const wrap = () => db.merge(SIGNALS, id, { wrap: { at: now() } });
  if (match.state.n === 0) {
    const off = await actions.callOff(id);
    if (!off.ok) await wrap(); // the settle pass puts it away later
    return;
  }
  await wrap();
  if (match.status === 'active' && match.state.next === mySeat) await actions.play(id, { t: 'enough' });
}

export const restWarm = (id: string): Promise<unknown> => db.merge(SIGNALS, id, { warmRest: true });

/** The only place where this game pays, posts or counts anything. Safe to repeat. */
const finished = new Set<string>();
const finishing = new Set<string>();
export async function finishGame(row: Row, me: string): Promise<void> {
  const { id, match: { state, players, config }, mySeat } = row;
  const key = `${id}|${me}`;
  if (state.n === 0 || finished.has(key) || finishing.has(key)) return;
  finishing.add(key);
  try {
    const count = state.count[mySeat];
    const dares = state.dares[mySeat];
    await finishPlay(
      { id, moduleId: MODULE, quiet: config.warm, ...(config.launch ? { launch: { ...config.launch } } : {}) },
      {
        tier: rewardTier(state.n),
        outcome: { kind: 'shared' },
        participants: players.filter((_, seat) => state.count[seat as 0 | 1] > 0),
        mode: 'classic',
        stats: { games: 1, cards: count, dares, shares: count - dares, bottles: state.bottles[mySeat] },
        bests: { longest: state.n },
        summaryLine: countLine(state),
      },
    );
    finished.add(key);
  } catch (err) {
    console.warn('[party-dare-share] a game will be finished later', err);
  } finally {
    finishing.delete(key);
  }
}

// ---- the settle pass and housekeeping (spec 4.11) -----------------------------------------------------------------

const settling = new Set<string>();

/** Closes what either of us wrapped and pays my share, whenever the lists change. */
export function useSettlePass(rows: readonly Row[], signals: ReadonlyMap<string, Signal>): void {
  const me = useMe();
  const { online } = useConnection();
  useEffect(() => {
    if (!online) return;
    const paid = new Set(rows.filter((r) => finished.has(`${r.id}|${me.id}`)).map((r) => r.id));
    for (const { do: what, id } of settlePlan(rows, signals, paid, now())) {
      if (what === 'finish') {
        const row = rows.find((r) => r.id === id);
        if (row) void finishGame(row, me.id);
      } else if (!settling.has(id)) {
        settling.add(id);
        const job = what === 'close' ? actions.play(id, { t: 'enough' }) : actions.callOff(id);
        void job.finally(() => settling.delete(id));
      }
    }
  }, [rows, signals, online, me.id]);
}

async function tidy(me: string, alive: () => boolean): Promise<void> {
  await Promise.all([game.collection, SIGNALS, EXTRAS, DRAFTS].map((c) => db.load(c)));
  const plan = housekeepingPlan({
    rows: rowsNow(me), signals: toMap(db.list<Signal>(SIGNALS)), extras: toMap(db.list<Extra>(EXTRAS)),
    drafts: toMap(db.list<Draft>(DRAFTS)), me, now: now(),
  });
  for (const chore of plan) {
    if (!alive()) return;
    if (chore.do === 'photo') {
      await blobs.remove(chore.blobId);
      await db.merge(EXTRAS, chore.id, { photoGone: true });
    } else {
      await db.del({ signal: SIGNALS, extra: EXTRAS, draft: DRAFTS }[chore.do], chore.id);
    }
  }
}

/** Once per visit to the lobby. */
export function useHousekeeping(): void {
  useKitChores();
  const me = useMe();
  const { online } = useConnection();
  useEffect(() => {
    if (!online) return;
    let here = true;
    // Nothing depends on this pass: what is left over goes with the next one.
    void tidy(me.id, () => here).catch(() => undefined);
    return () => { here = false; };
  }, [online, me.id]);
}

// ---- stamps and photos --------------------------------------------------------------------------------------------

export async function stampTurn(match: Pick<DsMatch, 'config'>, key: string, kind: 'share' | 'dare', to: string, stamp: StampId): Promise<void> {
  if (db.get<Extra>(EXTRAS, key)?.data?.stamp) return;
  await db.merge(EXTRAS, key, { stamp });
  await giveStamp(to, stamp, { moduleId: MODULE, label: kind === 'dare' ? 'a dare' : 'a share', roundKey: key, quiet: match.config.warm });
}

export async function removePhoto(key: string, blobId: string): Promise<void> {
  await blobs.remove(blobId);
  await db.merge(EXTRAS, key, { photoGone: true });
}

/** Another game cannot start while three are running. */
export const isFull = (rows: readonly Row[], signals: ReadonlyMap<string, Signal>): boolean =>
  rows.filter((r) => !isWrapped(r.match, signals.get(r.id))).length >= MAX_ACTIVE;
