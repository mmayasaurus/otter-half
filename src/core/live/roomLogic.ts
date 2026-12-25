// Pure reducers for a durable shared room: the document shape, round progression and per-member markers.
// `useRoom` (room.ts) stores exactly this shape in `<feature>.rooms/<roomId>`.

export type RoomMarkKind = 'seen' | 'ready';

/** A member's markers. Each holds the round number it was set in, so moving to the next round clears it for free. */
export interface RoomMarks {
  seen?: number | null;
  ready?: number | null;
}

export interface RoomData<S> {
  /** Shape version. */
  v: 1;
  /** The game's own shared state. */
  state: S;
  /** Current round, starting at 1. */
  round: number;
  /** How many times the room has been reset. Part of every round key, so a replay never collides with old answers. */
  game: number;
  /** Per-member markers, keyed by member id. */
  marks: Record<string, RoomMarks>;
}

export function createRoom<S>(initial: S): RoomData<S> {
  return { v: 1, state: initial, round: 1, game: 1, marks: {} };
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function positiveInt(x: unknown, fallback: number): number {
  return typeof x === 'number' && Number.isInteger(x) && x >= 1 ? x : fallback;
}

/**
 * Read whatever is stored (possibly nothing, possibly a document that so far only holds markers) as a complete room.
 */
export function normalizeRoom<S>(raw: unknown, initial: S): RoomData<S> {
  if (!isRecord(raw)) return createRoom(initial);
  const marks: Record<string, RoomMarks> = {};
  if (isRecord(raw.marks)) {
    for (const [memberId, m] of Object.entries(raw.marks)) {
      if (!isRecord(m)) continue;
      marks[memberId] = {
        ...(typeof m.seen === 'number' ? { seen: m.seen } : {}),
        ...(typeof m.ready === 'number' ? { ready: m.ready } : {}),
      };
    }
  }
  return {
    v: 1,
    state: 'state' in raw && raw.state !== undefined ? (raw.state as S) : initial,
    round: positiveInt(raw.round, 1),
    game: positiveInt(raw.game, 1),
    marks,
  };
}

/** Replace the game state. `fn` gets the current state and returns the next one (return the same value for "no change"). */
export function updateRoomState<S>(room: RoomData<S>, fn: (state: S) => S): RoomData<S> {
  const next = fn(room.state);
  return next === room.state ? room : { ...room, state: next };
}

/**
 * Move from round `fromRound` to the next one. Idempotent: if the room has already left `fromRound` (the partner
 * tapped "next" first) nothing changes — so two taps never skip a round.
 */
export function advanceRound<S>(room: RoomData<S>, fromRound: number, patch?: (state: S) => S): RoomData<S> {
  if (room.round !== fromRound) return room;
  return { ...room, round: room.round + 1, state: patch ? patch(room.state) : room.state };
}

/** Start over: round 1, fresh state, markers cleared, and a new game number so old sealed answers are left behind. */
export function resetRoom<S>(room: RoomData<S>, initial: S): RoomData<S> {
  return { v: 1, state: initial, round: 1, game: room.game + 1, marks: {} };
}

export function hasMark<S>(room: RoomData<S>, memberId: string | null | undefined, kind: RoomMarkKind): boolean {
  if (!memberId) return false;
  return room.marks[memberId]?.[kind] === markStamp(room);
}

export function allMarked<S>(room: RoomData<S>, memberIds: readonly string[], kind: RoomMarkKind): boolean {
  return memberIds.length > 0 && memberIds.every((id) => hasMark(room, id, kind));
}

/** The value a marker must hold to count for the current round of the current game. */
export function markStamp<S>(room: Pick<RoomData<S>, 'round' | 'game'>): number {
  return room.game * 100_000 + room.round;
}

/** JSON merge patch that sets (or clears) one member's marker — safe to send while the partner writes theirs. */
export function markPatch<S>(
  room: Pick<RoomData<S>, 'round' | 'game'>,
  memberId: string,
  kind: RoomMarkKind,
  on: boolean,
): { marks: Record<string, RoomMarks> } {
  return { marks: { [memberId]: { [kind]: on ? markStamp(room) : null } } };
}

/** The same marker applied locally (what the merge patch will produce). */
export function withMark<S>(room: RoomData<S>, memberId: string, kind: RoomMarkKind, on: boolean): RoomData<S> {
  const mine = { ...room.marks[memberId] };
  if (on) mine[kind] = markStamp(room);
  else delete mine[kind];
  return { ...room, marks: { ...room.marks, [memberId]: mine } };
}

const ID_SAFE = /[^A-Za-z0-9._-]/g;

/**
 * Key for "this round of this game in this room" — use it as the seal key and id prefix of sealed answers:
 * `roundKey('daily', room)` → 'daily.g1.r3'.
 */
export function roundKey(roomId: string, room: Pick<RoomData<unknown>, 'round' | 'game'>): string {
  return `${roomId.replace(ID_SAFE, '-')}.g${room.game}.r${room.round}`;
}

/** Document id of one member's sealed answer for a round. */
export function sealedDocId(key: string, memberId: string): string {
  return `${key}.${memberId}`.replace(ID_SAFE, '-');
}

export interface SealedDocLike<T> {
  id: string;
  data: T | null;
  locked: boolean;
  createdBy: string;
}

export interface SealedRoundView<T> {
  mine: T | null;
  theirs: T | null;
  iAnswered: boolean;
  theyAnswered: boolean;
  revealed: boolean;
}

/**
 * Work out a sealed round from the documents of its collection. A partner's document that exists but is still
 * `locked` counts as "they answered"; the round is revealed once both exist and theirs is readable.
 */
export function sealedRoundView<T>(
  docs: readonly SealedDocLike<T>[],
  key: string,
  meId: string,
  partnerId: string | null,
): SealedRoundView<T> {
  const myId = sealedDocId(key, meId);
  const theirId = partnerId ? sealedDocId(key, partnerId) : null;
  let mineDoc: SealedDocLike<T> | undefined;
  let theirDoc: SealedDocLike<T> | undefined;
  for (const d of docs) {
    if (d.id === myId) mineDoc = d;
    else if (theirId && d.id === theirId) theirDoc = d;
  }
  const iAnswered = Boolean(mineDoc);
  const theyAnswered = Boolean(theirDoc);
  const revealed = iAnswered && theyAnswered && !theirDoc!.locked && !mineDoc!.locked;
  return {
    mine: mineDoc && !mineDoc.locked ? mineDoc.data : null,
    theirs: revealed ? theirDoc!.data : null,
    iAnswered,
    theyAnswered,
    revealed,
  };
}
