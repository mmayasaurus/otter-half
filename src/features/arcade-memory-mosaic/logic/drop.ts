// What letting go of a group does (spec 4.6): snap, merge, and the few tiny documents to write.
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { AnchorDoc, BoardDoc, Offset, Seat } from '../types';
import { anchorId, edgeId, homeId } from './board';
import type { Board, Group } from './board';
import { pieceEdges } from './cut';
import type { Cut } from './cut';
import { clampOffset } from './table';
import type { Table } from './table';

/** Percent of a cell. */
export const TOLERANCE: Readonly<Record<ComfortLevel, number>> = { calm: 30, rolling: 22, choppy: 16 };
/** A nudge smaller than this writes nothing. */
export const MIN_MOVE = 2;

export interface DropInput {
  group: Group;
  /** Where it was let go. */
  at: Offset;
  /** Where it was picked up. */
  from: Offset;
  seat: Seat;
  comfort: ComfortLevel;
  /** Pieces hidden on this phone by the edges filter. */
  hidden?: ReadonlySet<number>;
  /** A piece of the group the partner is holding. */
  partnerHolds?: number;
  t: number;
}

export interface DropWrite { id: string; doc: BoardDoc }

export interface DropPlan {
  /** Where the group ends up. */
  ox: number;
  oy: number;
  snapped: boolean;
  /** The merged set is in the frame. */
  placed: boolean;
  /** It clicked straight into the frame. */
  toFrame: boolean;
  /** Links in this plan. */
  joins: number;
  /** Joined edges, for the puff of sand along the seam. */
  edges: number[];
  /** Everything now in one set with the dropped group. */
  pieces: number[];
  writes: DropWrite[];
}

export interface SnapTarget {
  kind: 'frame' | 'group';
  group?: Group;
  ox: number;
  oy: number;
  size: number;
}

interface Neighbour { group: Group; edge: number }

/** Groups that share an interior edge with `group`, each with the lowest such edge. */
function neighbours(board: Board, cut: Cut, input: Pick<DropInput, 'group' | 'hidden' | 'partnerHolds'>): Neighbour[] {
  const { group, hidden, partnerHolds } = input;
  const held = partnerHolds === undefined ? undefined : board.of[partnerHolds];
  const lowest = new Map<Group, number>();
  for (const p of group.pieces) {
    for (const { e, other } of pieceEdges(cut, p)) {
      const h = board.of[other];
      if (h === group) continue;
      if (h === held && !h.placed) continue;
      if (h.pieces.length === 1 && !h.placed && hidden?.has(h.id)) continue;
      const cur = lowest.get(h);
      if (cur === undefined || e < cur) lowest.set(h, e);
    }
  }
  return [...lowest].map(([g, edge]) => ({ group: g, edge }));
}

/** The snap that would happen at this offset, or undefined. Also drives the glow while dragging. */
export function findSnap(
  board: Board, cut: Cut, input: Pick<DropInput, 'group' | 'at' | 'comfort' | 'hidden' | 'partnerHolds'>,
): SnapTarget | undefined {
  const pct = TOLERANCE[input.comfort];
  const tx = Math.round((pct * cut.cw) / 100);
  const ty = Math.round((pct * cut.ch) / 100);
  const sizeOf = (dx: number, dy: number): number => {
    if (Math.abs(dx) > tx || Math.abs(dy) > ty) return Infinity;
    const a = dx * cut.ch;
    const b = dy * cut.cw;
    return a * a + b * b;
  };
  const { ox, oy } = input.at;
  let best: SnapTarget | undefined;
  if (input.comfort === 'calm' || input.group.hasBorder) {
    const size = sizeOf(ox, oy);
    if (size < Infinity) best = { kind: 'frame', ox: 0, oy: 0, size };
  }
  const near = neighbours(board, cut, input).sort((a, b) => a.group.id - b.group.id);
  for (const { group } of near) {
    const size = sizeOf(ox - group.ox, oy - group.oy);
    if (size < (best?.size ?? Infinity)) best = { kind: 'group', group, ox: group.ox, oy: group.oy, size };
  }
  return best;
}

export function planDrop(board: Board, cut: Cut, table: Table, input: DropInput): DropPlan {
  const { group, seat, from } = input;
  const at = clampOffset(cut, table, group.pieces, { ox: Math.round(input.at.ox), oy: Math.round(input.at.oy) });
  // Never older than the word it replaces, even when this phone's clock runs a little behind.
  const t = Math.max(input.t, group.t + 1);
  const target = findSnap(board, cut, { ...input, at });
  const base = { toFrame: false, joins: 0, edges: [] as number[], placed: false };

  if (!target) {
    const still = Math.abs(at.ox - from.ox) < MIN_MOVE && Math.abs(at.oy - from.oy) < MIN_MOVE;
    if (still) return { ...base, ox: group.ox, oy: group.oy, snapped: false, pieces: group.pieces, writes: [] };
    const doc: AnchorDoc = { p: group.id, ox: at.ox, oy: at.oy, n: group.pieces.length, t, by: seat };
    return { ...base, ...at, snapped: false, pieces: group.pieces, writes: [{ id: anchorId(group.id, seat), doc }] };
  }

  const { ox, oy } = target;
  const all = neighbours(board, cut, input);
  const merged: Group[] = [group];
  const writes: DropWrite[] = [];
  const edges: number[] = [];
  let placed = false;
  let newest = t;
  if (target.kind === 'frame') {
    writes.push({ id: homeId(group.id), doc: { h: group.id, by: seat, t } });
    placed = true;
  }
  const join = ({ group: h, edge }: Neighbour): void => {
    // The placed group is already in the same set as the frame: a second link would say nothing new.
    if (!(h.placed && placed)) {
      writes.push({ id: edgeId(edge), doc: { e: edge, by: seat, t } });
    }
    edges.push(edge);
    merged.push(h);
    newest = Math.max(newest, h.t + 1);
    if (h.placed) placed = true;
  };
  const first = all.find((h) => h.group === target.group);
  if (first) join(first);
  const rest = all.filter((h) => h !== first && h.group.ox === ox && h.group.oy === oy).sort((a, b) => a.group.id - b.group.id);
  for (const h of rest) join(h);

  const joins = writes.length;
  const pieces = merged.flatMap((g) => g.pieces).sort((a, b) => a - b);
  if (!placed) {
    const doc: AnchorDoc = { p: pieces[0], ox, oy, n: pieces.length, t: newest, by: seat };
    writes.push({ id: anchorId(pieces[0], seat), doc });
  }
  return { ox, oy, snapped: true, placed, toFrame: target.kind === 'frame', joins, edges, pieces, writes };
}
