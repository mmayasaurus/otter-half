// Paw flags on what my partner brought in while I was away (spec 4.8). Pure.
import type { DenState, MemberId, ServerTime } from '../types';
import { isPlaced, type PlacedPiece } from './pieces';
import { nookKeyOf } from './rooms';

export const MAX_FLAGS = 5;
/** a stretch of time I was not looking at the den: (from, to] */
export interface Away { from: ServerTime; to: ServerTime }

export interface FlagView { shown: PlacedPiece[]; more: number }

export function flags(state: DenState, me: MemberId, away: readonly Away[], tapped: ReadonlySet<string>): FlagView {
  const mine = nookKeyOf(state.nooks, me);
  const fresh: PlacedPiece[] = [];
  for (const piece of state.pieces.values()) {
    const arrived = piece.doc?.arrived;
    if (!arrived || !isPlaced(piece) || piece.where === mine || arrived.by === me || tapped.has(piece.id)) continue;
    if (away.some((gap) => arrived.at > gap.from && arrived.at <= gap.to)) fresh.push(piece);
  }
  fresh.sort((a, b) => b.doc!.arrived!.at - a.doc!.arrived!.at || (a.id < b.id ? -1 : 1));
  return { shown: fresh.slice(0, MAX_FLAGS), more: Math.max(0, fresh.length - MAX_FLAGS) };
}

/** A very first visit starts with nothing flagged. */
export function entryGap(seenAt: ServerTime, now: ServerTime): Away {
  return { from: seenAt > 0 ? seenAt : now, to: now };
}
