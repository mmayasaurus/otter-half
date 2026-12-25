// The board as a pure function of two kinds of tiny documents (spec 4.4): links ("this edge is joined", "this
// piece's group is in the frame") and anchors ("the group with this piece sits here"). Any order, any repeats.
import type { AnchorDoc, EdgeLinkDoc, HomeLinkDoc, Seat } from '../types';
import { edgePieces, isBorder } from './cut';
import type { Cut } from './cut';

export interface Link { id: string; t: number; by: Seat; e?: number; h?: number }
export interface Anchor extends AnchorDoc { id: string }

export interface Group {
  /** Lowest piece index: the group's name. */
  id: number;
  pieces: number[];
  /** In the frame: at (0, 0) and immovable. */
  placed: boolean;
  ox: number;
  oy: number;
  /** When it was last put down; 0 = never moved. */
  t: number;
  hasBorder: boolean;
}

export interface Board {
  /** Bottom to top. */
  groups: Group[];
  /** Piece index → its group. */
  of: Group[];
  tally: [number, number];
  joined: number;
  /** Links that merged two sets, oldest first. */
  effective: Link[];
  /** Every piece is in one set. */
  complete: boolean;
}

export const edgeId = (e: number): string => `e${e}`;
export const homeId = (p: number): string => `h${p}`;
export const anchorId = (p: number, seat: Seat): string => `a${p}-${seat}`;

const seatOf = (v: unknown): v is Seat => v === 0 || v === 1;
const whole = (v: unknown, below: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < below;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Sorts raw documents into links and anchors; anything malformed is ignored rather than trusted. */
export function readBoardDocs(
  cut: Pick<Cut, 'n' | 'e'>, docs: ReadonlyArray<{ id: string; data: unknown }>,
): { links: Link[]; anchors: Anchor[] } {
  const links: Link[] = [];
  const anchors: Anchor[] = [];
  for (const { id, data } of docs) {
    if (!data || typeof data !== 'object') continue;
    const d = data as Partial<EdgeLinkDoc & HomeLinkDoc & AnchorDoc>;
    if (!seatOf(d.by) || !finite(d.t)) continue;
    if (id[0] === 'e' && whole(d.e, cut.e)) links.push({ id, t: d.t, by: d.by, e: d.e });
    else if (id[0] === 'h' && whole(d.h, cut.n)) links.push({ id, t: d.t, by: d.by, h: d.h });
    else if (id[0] === 'a' && whole(d.p, cut.n) && finite(d.ox) && finite(d.oy) && finite(d.n)) {
      anchors.push({ id, p: d.p, ox: d.ox, oy: d.oy, n: d.n, t: d.t, by: d.by });
    }
  }
  return { links, anchors };
}

/** Is `a` a better word on where a group sits than `b`? Bigger assembly, then later, then lower piece and seat. */
function outranks(a: Anchor, b: Anchor): boolean {
  if (a.n !== b.n) return a.n > b.n;
  if (a.t !== b.t) return a.t > b.t;
  if (a.p !== b.p) return a.p < b.p;
  return a.by < b.by;
}

export function resolveBoard(
  cut: Pick<Cut, 'cols' | 'rows' | 'n'>, scatter: ArrayLike<number>, links: readonly Link[], anchors: readonly Anchor[],
): Board {
  const { n } = cut;
  const FRAME = n;
  const parent = new Int32Array(n + 1);
  for (let i = 0; i <= n; i++) parent[i] = i;
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    while (parent[x] !== root) {
      const next = parent[x];
      parent[x] = root;
      x = next;
    }
    return root;
  };

  const tally: [number, number] = [0, 0];
  const effective: Link[] = [];
  const sorted = [...links].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const link of sorted) {
    const [x, y] = link.e !== undefined ? edgePieces(cut, link.e) : [link.h ?? 0, FRAME];
    const a = find(x);
    const b = find(y);
    if (a === b) continue;
    parent[Math.max(a, b)] = Math.min(a, b);
    tally[link.by]++;
    effective.push(link);
  }

  const best = new Map<number, Anchor>();
  for (const anchor of anchors) {
    const root = find(anchor.p);
    const cur = best.get(root);
    if (!cur || outranks(anchor, cur)) best.set(root, anchor);
  }

  const frameRoot = find(FRAME);
  const byRoot = new Map<number, Group>();
  const of: Group[] = new Array<Group>(n);
  for (let p = 0; p < n; p++) {
    const root = find(p);
    let group = byRoot.get(root);
    if (!group) {
      const placed = root === frameRoot;
      const anchor = placed ? undefined : best.get(root);
      // Pieces are visited in index order, so `p` is the lowest piece of the group here.
      group = {
        id: p, pieces: [], placed, hasBorder: false, t: anchor?.t ?? 0,
        ox: placed ? 0 : anchor?.ox ?? scatter[p * 2],
        oy: placed ? 0 : anchor?.oy ?? scatter[p * 2 + 1],
      };
      byRoot.set(root, group);
    }
    group.pieces.push(p);
    if (isBorder(cut, p)) group.hasBorder = true;
    of[p] = group;
  }
  const groups = [...byRoot.values()].sort((a, b) => Number(b.placed) - Number(a.placed) || a.t - b.t || a.id - b.id);
  return { groups, of, tally, joined: tally[0] + tally[1], effective, complete: groups.length === 1 };
}

/** What a member's partner joined after `since`: how many, and which groups they grew. */
export function joinsSince(board: Board, cut: Pick<Cut, 'cols' | 'rows'>, by: Seat, since: number): { count: number; groups: Group[] } {
  const groups = new Set<Group>();
  let count = 0;
  for (const link of board.effective) {
    if (link.by !== by || link.t <= since) continue;
    count++;
    groups.add(board.of[link.e !== undefined ? edgePieces(cut, link.e)[0] : link.h ?? 0]);
  }
  return { count, groups: [...groups] };
}

export interface FinishPlan {
  doneBy: Seat;
  tally: [number, number];
  /** Present when the last join happened outside the frame: the picture still ends up in it. */
  home?: { id: string; doc: HomeLinkDoc };
}

/** Undefined until the board is complete. */
export function planFinish(board: Board): FinishPlan | undefined {
  if (!board.complete) return undefined;
  const last = board.effective[board.effective.length - 1];
  if (!last) return undefined;
  const whole = board.groups[0];
  const tally: [number, number] = [...board.tally];
  if (whole.placed) return { doneBy: last.by, tally };
  tally[last.by]++;
  return { doneBy: last.by, tally, home: { id: homeId(whole.id), doc: { h: whole.id, by: last.by, t: last.t + 1 } } };
}

/** Every border piece sits in the frame. */
export function borderPlaced(board: Board, cut: Pick<Cut, 'cols' | 'rows' | 'n'>): boolean {
  for (let p = 0; p < cut.n; p++) if (isBorder(cut, p) && !board.of[p].placed) return false;
  return true;
}

/** Edges filter (spec 4.10): loose interior singles that nobody is holding. */
export function hiddenByEdges(board: Board, held: ReadonlySet<number>): Set<number> {
  const out = new Set<number>();
  for (const g of board.groups) {
    if (g.placed || g.pieces.length > 1 || g.hasBorder || held.has(g.id)) continue;
    out.add(g.id);
  }
  return out;
}
