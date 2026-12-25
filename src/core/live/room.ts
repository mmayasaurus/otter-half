// useRoom — a durable shared room document for games played in rounds on any schedule — and useSealedRound for
// "both answer, then reveal". Built on synced documents: everything survives reloads and works hours apart.
import { useCallback, useMemo, useRef } from 'react';
import { db, useCollection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import {
  advanceRound,
  hasMark,
  markPatch,
  normalizeRoom,
  resetRoom,
  roundKey,
  sealedDocId,
  sealedRoundView,
  updateRoomState,
  type RoomData,
  type RoomMarkKind,
  type SealedRoundView,
} from './roomLogic';

export interface RoomFlags {
  mine: boolean;
  /** False while there is no partner. */
  theirs: boolean;
  /** Both partners (just me when not paired yet). */
  both: boolean;
}

export interface Room<S> {
  /** The game's shared state (`initial` until anything has been written). */
  state: S;
  /** Current round, from 1. */
  round: number;
  /** Game number, from 1; goes up with every reset(). */
  game: number;
  /** '<roomId>.g<game>.r<round>' — pass it to useSealedRound. */
  roundKey: string;
  /** True only until the local cache has been read (milliseconds). */
  loading: boolean;
  /** Something has been written to this room. */
  exists: boolean;
  /**
   * Change the state: `fn` gets the latest state and returns the next. Compare-and-set with retry, so two phones
   * updating at once both land — which means `fn` must be pure (it can run more than once) and the call needs
   * the server: it rejects with OfflineError when offline, ConflictError if it keeps losing the race.
   */
  update(fn: (state: S) => S): Promise<S>;
  /**
   * Leave the round this `Room` value was rendered with, optionally changing the state in the same write. Safe
   * for both partners to call for the same round: the room advances once, and a late tap on an old screen does
   * nothing. Resolves with the round the room is in afterwards.
   */
  nextRound(patch?: (state: S) => S): Promise<number>;
  /**
   * Start a new game: round 1, `next` (default: `initial`) as state, markers cleared, a new game number. Like
   * nextRound it is tied to the game it was rendered with, so two resets at once start one new game, not two.
   */
  reset(next?: S): Promise<void>;
  /** "I'm ready" markers for the current round. Cleared automatically when the round changes. */
  ready: RoomFlags;
  setReady(on?: boolean): Promise<void>;
  /** "I've seen it" markers for the current round (e.g. each partner has looked at the reveal). */
  seen: RoomFlags;
  markSeen(on?: boolean): Promise<void>;
}

/** The collection rooms of a feature live in. */
export function roomCollection(feature: string): string {
  return `${feature}.rooms`;
}

/**
 * A durable room shared by both partners: `useRoom<RoomState>('party-wavelength', 'main', initialState)`.
 * Stored as one document `<feature>.rooms/<roomId>`; `state` must be JSON and stay small (a few KB).
 */
export function useRoom<S>(feature: string, roomId: string, initial: S): Room<S> {
  const me = useMe();
  const partner = usePartner();
  const coll = roomCollection(feature);
  const { doc, loading } = useDoc<RoomData<S>>(coll, roomId);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  const raw = doc && !doc.locked ? doc.data : undefined;
  // `initial` is read through a ref on purpose: callers usually pass a fresh object literal every render.
  const room = useMemo(() => normalizeRoom<S>(raw, initialRef.current), [raw]);
  const roomRef = useRef(room);
  roomRef.current = room;

  const write = useCallback(
    async (fn: (cur: RoomData<S>) => RoomData<S>): Promise<RoomData<S>> => {
      const written = await db.update<RoomData<S>>(coll, roomId, (cur) => fn(normalizeRoom<S>(cur, initialRef.current)));
      return normalizeRoom<S>(written?.data, initialRef.current);
    },
    [coll, roomId],
  );

  const update = useCallback(
    async (fn: (state: S) => S): Promise<S> => (await write((cur) => updateRoomState(cur, fn))).state,
    [write],
  );

  // Bound to the rendered round and game on purpose: what the player saw when they tapped is what they leave.
  const { round, game } = room;
  const nextRound = useCallback(
    async (patch?: (state: S) => S): Promise<number> => {
      return (await write((cur) => (cur.game === game ? advanceRound(cur, round, patch) : cur))).round;
    },
    [write, round, game],
  );

  const reset = useCallback(
    async (next?: S): Promise<void> => {
      await write((cur) => (cur.game === game ? resetRoom(cur, next === undefined ? initialRef.current : next) : cur));
    },
    [write, game],
  );

  const mark = useCallback(
    async (kind: RoomMarkKind, on: boolean): Promise<void> => {
      const cur = roomRef.current;
      if (hasMark(cur, me.id, kind) === on) return;
      await db.merge(coll, roomId, markPatch(cur, me.id, kind, on) as unknown as Json);
    },
    [coll, roomId, me.id],
  );
  const setReady = useCallback((on = true) => mark('ready', on), [mark]);
  const markSeen = useCallback((on = true) => mark('seen', on), [mark]);

  const partnerId = partner?.id ?? null;
  return useMemo(() => {
    const flags = (kind: RoomMarkKind): RoomFlags => {
      const mine = hasMark(room, me.id, kind);
      const theirs = hasMark(room, partnerId, kind);
      return { mine, theirs, both: mine && (partnerId === null || theirs) };
    };
    return {
      state: room.state,
      round: room.round,
      game: room.game,
      roundKey: roundKey(roomId, room),
      loading,
      exists: raw !== undefined,
      update,
      nextRound,
      reset,
      ready: flags('ready'),
      setReady,
      seen: flags('seen'),
      markSeen,
    };
  }, [room, raw, loading, roomId, me.id, partnerId, update, nextRound, reset, setReady, markSeen]);
}

export interface SealedRound<T> extends SealedRoundView<T> {
  /**
   * Seal my answer for this round. Resolves true when it was written, false when I had already answered (an
   * answer cannot be changed once sealed). The write is optimistic and offline-safe.
   */
  submit(answer: T): Promise<boolean>;
  /** True only until the local cache has been read. */
  loading: boolean;
}

/**
 * "Both answer, then reveal": each partner seals an answer under the same `roundKey`; neither can read the
 * other's until both exist — then the server opens both at once.
 *
 * `const round = useSealedRound<number>('party-wavelength.picks', room.roundKey)`
 * → `{ mine, theirs, iAnswered, theyAnswered, revealed, submit }`.
 * Pass `null` as the key while there is no round to answer.
 */
export function useSealedRound<T>(collection: string, key: string | null | undefined): SealedRound<T> {
  const me = useMe();
  const partner = usePartner();
  const { docs, loading } = useCollection<T>(collection);
  const partnerId = partner?.id ?? null;
  const view = useMemo(
    () =>
      key
        ? sealedRoundView<T>(docs, key, me.id, partnerId)
        : { mine: null, theirs: null, iAnswered: false, theyAnswered: false, revealed: false },
    [docs, key, me.id, partnerId],
  );
  const submit = useCallback(
    async (answer: T): Promise<boolean> => {
      if (!key) return false;
      const id = sealedDocId(key, me.id);
      if (db.get(collection, id)) return false;
      await db.set<T>(collection, id, answer, { sealed: key });
      return true;
    },
    [collection, key, me.id],
  );
  return useMemo(() => ({ ...view, submit, loading }), [view, submit, loading]);
}
