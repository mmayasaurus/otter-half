// Saving a room as a plan and putting one up (spec 3.6, 4.14). Pure.
import type { DenState, MemberId, PlacementWrite, PlanDoc, PlanPiece, RoomKey, ServerTime } from '../types';
import { checkSpot, nearestFit, sameSpot, type Placed } from './fit';
import { isPlaced, piecesIn } from './pieces';
import { landing, putAway } from './moves';
import { ROOMS, nookKeyOf } from './rooms';

export const MAX_PLANS = 6;
export const NAME_MAX = 24;
export const AUTO_COMMONS = 'auto-commons';
export const autoPlanId = (room: 'nook' | 'commons', me: MemberId) => (room === 'commons' ? AUTO_COMMONS : `auto-${me}`);

export function snapshot(state: DenState, room: RoomKey): PlanPiece[] {
  return piecesIn(state, room).map((p) => ({ ...p.spot, ownedId: p.id, itemId: p.item.itemId }));
}

export function cleanPlanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
}

export interface PlanResult {
  /** the arrangement as it is now, to be saved first; null when there is nothing to change */
  auto: PlanDoc | null;
  writes: Required<PlacementWrite>[];
  moved: number;
  tucked: number;
  /** in the partner's nook, or not mine to carry here */
  busy: number;
  /** no longer anyone's */
  gone: number;
}

export function planApply(plan: PlanDoc, state: DenState, me: MemberId, now: ServerTime, batch: string): PlanResult {
  const empty: PlanResult = { auto: null, writes: [], moved: 0, tucked: 0, busy: 0, gone: 0 };
  const mine = nookKeyOf(state.nooks, me);
  const to: RoomKey | null = plan.room === 'commons' ? 'commons' : mine;
  if (!to || (plan.room === 'nook' && plan.nookOf !== me)) return { ...empty, busy: plan.pieces.length };

  const out: PlanResult = { ...empty, writes: [] };
  const named = new Set<string>();
  const settled: Placed[] = [];
  for (const want of plan.pieces) {
    const piece = state.pieces.get(want.ownedId);
    if (!piece) { out.gone += 1; continue; }
    named.add(piece.id);
    const theirs = piece.item.owner !== 'raft' && piece.item.owner !== me;
    const elsewhere = isPlaced(piece) && piece.where !== 'commons' && piece.where !== mine;
    if (elsewhere || (theirs && (to !== 'commons' || piece.where === 'free'))) { out.busy += 1; continue; }
    const { ownedId: _id, itemId: _item, ...spot } = want;
    // a plan is a valid arrangement by construction; only a changed catalog can make a spot stop fitting
    const target = checkSpot(ROOMS[to], piece, spot, settled).ok ? spot : nearestFit(ROOMS[to], piece, spot, settled);
    if (!target) { named.delete(piece.id); continue; }
    settled.push({ id: piece.id, def: piece.def, spot: target });
    if (piece.where === to && piece.spot && sameSpot(piece.spot, target)) continue;
    out.moved += 1;
    out.writes.push({ id: piece.id, ifRev: piece.rev, next: landing(piece, to, target, state, me, now, 'layout', batch) });
  }
  for (const piece of piecesIn(state, to)) {
    if (named.has(piece.id)) continue;
    out.tucked += 1;
    out.writes.push({ id: piece.id, ifRev: piece.rev, next: putAway(piece, me, now, 'layout', batch) });
  }
  if (out.writes.length) {
    out.auto = {
      room: plan.room, ...(plan.room === 'nook' ? { nookOf: me } : {}), name: autoName(plan), auto: true,
      savedBy: me, savedAt: now, pieces: snapshot(state, to),
    };
  }
  return out;
}

/** 'Before "Lantern night"'; putting the automatic plan up again swaps back and forth without nesting names. */
export function autoName(plan: PlanDoc): string {
  return plan.auto ? 'last change' : plan.name;
}
