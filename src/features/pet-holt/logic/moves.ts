// Who may move what, what gets written, putting back, and pieces that landed on each other (spec 4.5 to 4.7). Pure.
import type { Action, DenPiece, DenState, MemberId, MoveKind, MoveReason, Placement, PlacementWrite, PrevSpot, RoomKey, ServerTime, Spot } from '../types';
import { checkSpot, collides, nearestFit, sameSpot, type Placed } from './fit';
import { isPlaced, laneCount, piecesIn, type PlacedPiece } from './pieces';
import { ROOMS, isLane, nookKeyOf, ownerOfRoom } from './rooms';

export const PUT_BACK_MS = 86_400_000;
export const HOP_AFTER_MS = 1_500;
export const HOP_OTHER_AFTER_MS = 15_000;

export interface MoveContext {
  me: MemberId;
  now: ServerTime;
  online: boolean;
  /** pieces my partner is holding right now */
  held?: ReadonlySet<string>;
}
export type Planned = { ok: true; write: PlacementWrite } | { ok: false; reason: MoveReason };

const refuse = (reason: MoveReason): Planned => ({ ok: false, reason });

/** Everything about a placement except where it is. */
function base(piece: DenPiece): Pick<Placement, 'itemId' | 'variant' | 'arrived'> {
  return {
    itemId: piece.item.itemId,
    ...(piece.item.variant ? { variant: piece.item.variant } : {}),
    ...(piece.doc?.arrived ? { arrived: piece.doc.arrived } : {}),
  };
}

function prevOf(piece: DenPiece): PrevSpot | null {
  return piece.where === 'commons' && piece.spot ? { room: 'commons', ...piece.spot } : null;
}

/** The placement a piece gets when it lands in a room. */
export function landing(piece: DenPiece, to: RoomKey, spot: Spot, state: DenState, me: MemberId, now: ServerTime, kind: MoveKind, batch?: string): Placement {
  const owner = ownerOfRoom(state.nooks, to);
  return {
    ...base(piece),
    ...spot,
    room: owner ? 'nook' : 'commons',
    ...(owner ? { nookOf: owner } : {}),
    moved: { by: me, at: now, kind, ...(batch ? { batch } : {}) },
    ...(piece.where !== to ? { arrived: { by: me, at: now } } : {}),
    prev: prevOf(piece),
  };
}

/** The placement of a piece that is off show: a personal one goes home from a nook, everything else to the chest. */
export function putAway(piece: DenPiece, me: MemberId, now: ServerTime, kind: MoveKind, batch?: string): Placement {
  const home = piece.where !== 'commons' && piece.where !== 'chest' && piece.item.owner !== 'raft';
  return {
    ...base(piece),
    room: home ? 'stowed' : 'chest',
    moved: { by: me, at: now, kind, ...(batch ? { batch } : {}) },
    prev: prevOf(piece),
  };
}

/**
 * Only I can ever write my own things between my nook and my drawer, or shuffle anything inside my nook, so those
 * writes are plain and work at sea. Everything else is claimed with a compare-and-set.
 */
export function isShared(piece: DenPiece, to: RoomKey | 'away' | 'home', myNook: RoomKey | null): boolean {
  if (piece.where === myNook && to === myNook) return false;
  if (piece.item.owner === 'raft') return true;
  if (piece.where === 'commons' || piece.where === 'chest') return true;
  return to === 'commons';
}

export function planMove(state: DenState, id: string, action: Action, ctx: MoveContext): Planned {
  const piece = state.pieces.get(id);
  if (!piece) return refuse('gone');
  const { me, now } = ctx;
  const mine = nookKeyOf(state.nooks, me);
  const { owner } = piece.item;
  if (isPlaced(piece) && piece.where !== 'commons' && piece.where !== mine) return refuse('not-your-nook');
  if (ctx.held?.has(id)) return refuse('held-by-partner');

  if (action.do === 'undo') {
    if (!canPutBack(piece, me, now)) return refuse('nothing-to-undo');
    const guard = guardWrite(piece, true, ctx);
    if (guard) return refuse(guard);
    const { room: _room, ...want } = piece.doc!.prev!;
    const others = piecesIn(state, 'commons').filter((p) => p.id !== id);
    if (piece.where !== 'commons' && isLane(piece.def.zone) && laneCount(state, 'commons') >= ROOMS.commons.cap) return refuse('room-full');
    const fits = checkSpot(ROOMS.commons, piece, want, others).ok;
    const spot = fits ? want : nearestFit(ROOMS.commons, piece, want, others);
    if (!spot) return refuse('no-room-back');
    return {
      ok: true,
      write: { id, ifRev: piece.rev, next: { ...base(piece), ...spot, room: 'commons', moved: { by: me, at: now, kind: 'undo' }, prev: null } },
    };
  }

  if (action.do === 'home') {
    if (owner !== me) return refuse('not-yours');
    if (piece.where !== 'chest') return refuse('gone');
    const guard = guardWrite(piece, true, ctx);
    if (guard) return refuse(guard);
    return { ok: true, write: { id, ifRev: piece.rev, next: { ...base(piece), room: 'stowed', moved: { by: me, at: now, kind: 'away' }, prev: null } } };
  }

  if (action.do === 'away') {
    if (!isPlaced(piece)) return refuse('gone');
    const shared = isShared(piece, 'away', mine);
    const guard = guardWrite(piece, shared, ctx);
    if (guard) return refuse(guard);
    return { ok: true, write: { id, next: putAway(piece, me, now, 'away'), ...(shared ? { ifRev: piece.rev } : {}) } };
  }

  const { to, spot } = action;
  if (to !== 'commons' && to !== mine) return refuse('not-your-nook');
  const theirs = owner !== 'raft' && owner !== me;
  if (theirs && (to !== 'commons' || piece.where === 'free')) return refuse('not-yours');
  const shared = isShared(piece, to, mine);
  const guard = guardWrite(piece, shared, ctx);
  if (guard) return refuse(guard);
  if (piece.where !== to && isLane(piece.def.zone) && laneCount(state, to) >= ROOMS[to].cap) return refuse('room-full');
  const check = checkSpot(ROOMS[to], piece, spot, piecesIn(state, to));
  if (!check.ok) return refuse(check.reason);
  const kind: MoveKind = isPlaced(piece) ? 'move' : 'place';
  const next = landing(piece, to, spot, state, me, now, kind);
  if (action.restore) {
    if (piece.doc?.arrived) next.arrived = piece.doc.arrived; else delete next.arrived;
  }
  return { ok: true, write: { id, next, ...(shared ? { ifRev: piece.rev } : {}) } };
}

function guardWrite(piece: DenPiece, shared: boolean, ctx: MoveContext): MoveReason | null {
  if (piece.inFlight) return 'pending';
  if (!shared) return null;
  if (!ctx.online) return 'offline-shared';
  return piece.pending ? 'pending' : null;
}

/** Can I lift this piece at all? (Used before a drag starts, so nothing rises that would only spring back.) */
export function liftReason(state: DenState, id: string, room: RoomKey, ctx: MoveContext): MoveReason | null {
  const piece = state.pieces.get(id);
  if (!piece) return 'gone';
  const mine = nookKeyOf(state.nooks, ctx.me);
  if (isPlaced(piece) && piece.where !== 'commons' && piece.where !== mine) return 'not-your-nook';
  if (ctx.held?.has(id)) return 'held-by-partner';
  const theirs = piece.item.owner !== 'raft' && piece.item.owner !== ctx.me;
  if (theirs && room !== 'commons') return 'not-yours';
  return guardWrite(piece, isShared(piece, room, mine), ctx);
}

/** A partner's last move in shared space can be put back for a day (4.6). */
export function canPutBack(piece: Pick<DenPiece, 'doc' | 'where'>, me: MemberId, now: ServerTime): boolean {
  const { doc, where } = piece;
  return Boolean(doc?.prev) && doc!.moved.by !== me && doc!.moved.kind !== 'undo'
    && now - doc!.moved.at < PUT_BACK_MS && (where === 'commons' || where === 'chest');
}

/** Pieces that landed on a spot somebody took a moment earlier: the later one gives way (4.7). */
export function findBumped(state: DenState, room: RoomKey): PlacedPiece[] {
  const seated: PlacedPiece[] = [];
  const bumped: PlacedPiece[] = [];
  const at = (p: PlacedPiece) => p.doc?.moved.at ?? 0;
  const byTime = piecesIn(state, room).sort((a, b) => at(a) - at(b) || (a.id < b.id ? -1 : 1));
  for (const piece of byTime) {
    (seated.some((s) => collides(ROOMS[room], piece, s)) ? bumped : seated).push(piece);
  }
  return bumped;
}

/** The repair for one bumped piece: hop to the nearest free spot, or step aside entirely when there is none. */
export function planHop(state: DenState, piece: PlacedPiece, ctx: MoveContext): Planned {
  const mine = nookKeyOf(state.nooks, ctx.me);
  if (piece.where !== 'commons' && piece.where !== mine) return refuse('not-your-nook');
  const others: Placed[] = piecesIn(state, piece.where).filter((p) => p.id !== piece.id);
  const spot = nearestFit(ROOMS[piece.where], piece, piece.spot, others);
  const shared = isShared(piece, spot ? piece.where : 'away', mine);
  const guard = guardWrite(piece, shared, ctx);
  if (guard) return refuse(guard);
  const keep = { moved: { by: ctx.me, at: ctx.now, kind: 'move' as const }, prev: piece.doc?.prev ?? null };
  const next: Placement = spot
    ? { ...landing(piece, piece.where, spot, state, ctx.me, ctx.now, 'move'), ...keep }
    : { ...putAway(piece, ctx.me, ctx.now, 'away') };
  return { ok: true, write: { id: piece.id, next, ...(shared ? { ifRev: piece.rev } : {}) } };
}

/** May this phone repair that overlap now? The one that dropped the piece goes first. */
export function mayHop(piece: PlacedPiece, me: MemberId, now: ServerTime): boolean {
  const moved = piece.doc?.moved;
  if (!moved) return false;
  return now - moved.at >= (moved.by === me ? HOP_AFTER_MS : HOP_OTHER_AFTER_MS);
}

export { sameSpot };
