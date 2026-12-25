// The Shared Pool as an append-only log. Every phone replays the same moves in id order, so the board never
// needs a lock: opened cells are the union of all dips, whatever order they arrived in.
import { dipInPlace, newPool, type PoolState, type Who } from './pool';
import { boardFor } from './layout';
import { TIDE_GAP_CAP_MS, type BoardSpec } from './spec';

export type PoolMove =
  /** A dip: one cell, or the cells of a chord (resolved on the tapping phone). */
  | { t: 'd'; c: number[]; at: number }
  /** Kelp planted or lifted. */
  | { t: 'k'; c: number; on: boolean; at: number };

/** A move with the id of its document and who wrote it. */
export interface LoggedMove {
  id: string;
  by: Who;
  move: PoolMove;
}

export interface Replayed {
  state: PoolState;
  /** For each cell, the id of the move that opened or woke it; undefined while covered. */
  openedAt: (string | undefined)[];
  /** The highest move id, '' for an empty log. */
  last: string;
}

function byId(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Tolerates anything a damaged document may hold. */
export function isPoolMove(v: unknown): v is PoolMove {
  if (!v || typeof v !== 'object') return false;
  const m = v as Partial<Record<'t' | 'c' | 'on' | 'at', unknown>>;
  if (typeof m.at !== 'number') return false;
  if (m.t === 'd') return Array.isArray(m.c) && m.c.every((c) => Number.isInteger(c));
  return m.t === 'k' && Number.isInteger(m.c) && typeof m.on === 'boolean';
}

/** Recomputes the board from scratch. Input order does not matter. */
export function replayPool(spec: BoardSpec, board: { layout: Uint8Array; counts: Uint8Array }, moves: readonly LoggedMove[]): Replayed {
  const sorted = moves.slice().sort(byId);
  const state = newPool(spec, board.layout, board.counts);
  const openedAt: (string | undefined)[] = new Array<string | undefined>(state.open.length).fill(undefined);
  const kelp = new Map<number, Who | 0>();
  for (const { id, by, move } of sorted) {
    if (move.t === 'k') {
      if (move.c >= 0 && move.c < state.kelp.length) kelp.set(move.c, move.on ? by : 0);
      continue;
    }
    const opened: number[] = [];
    const ouched: number[] = [];
    for (const c of move.c) dipInPlace(state, c, by, opened, ouched);
    for (const c of opened) openedAt[c] = id;
    for (const c of ouched) openedAt[c] = id;
  }
  for (const [cell, who] of kelp) if (who && !state.open[cell] && !state.ouch[cell]) state.kelp[cell] = who;
  return { state, openedAt, last: sorted.length ? sorted[sorted.length - 1]!.id : '' };
}

/** Same, from the four numbers a pool document stores. */
export function replayStored(spec: BoardSpec, pool: { seed: number; first: number; gen: number }, moves: readonly LoggedMove[]): Replayed {
  return replayPool(spec, boardFor(spec, pool.seed, pool.first, pool.gen), moves);
}

function inTime(moves: readonly LoggedMove[]): LoggedMove[] {
  return moves.slice().sort((a, b) => a.move.at - b.move.at || byId(a, b));
}

/** Active tide time: every gap between two moves counts, but never for more than 20 seconds. */
export function tideMs(moves: readonly LoggedMove[]): number {
  const sorted = inTime(moves);
  let sum = 0;
  for (let i = 1; i < sorted.length; i++) sum += Math.min(sorted[i]!.move.at - sorted[i - 1]!.move.at, TIDE_GAP_CAP_MS);
  return sum;
}

/** The latest tap in the log, or 0. */
export function lastMoveAt(moves: readonly LoggedMove[]): number {
  let at = 0;
  for (const m of moves) if (m.move.at > at) at = m.move.at;
  return at;
}

/** What the HUD clock shows: it parks once nobody has moved for 20 seconds. */
export function liveTideMs(moves: readonly LoggedMove[], nowMs: number): number {
  if (moves.length === 0) return 0;
  return tideMs(moves) + Math.max(0, Math.min(nowMs - lastMoveAt(moves), TIDE_GAP_CAP_MS));
}

/** What the other partner did after the move `seen`: cells they opened or woke, and kelp still standing. */
export function sinceSeen(r: Replayed, moves: readonly LoggedMove[], seen: string, other: Who): { cells: number[]; kelp: number } {
  const author = new Map(moves.map((m) => [m.id, m.by]));
  const cells: number[] = [];
  r.openedAt.forEach((id, cell) => {
    if (id !== undefined && id > seen && author.get(id) === other) cells.push(cell);
  });
  const planted = new Set<number>();
  for (const m of moves) if (m.id > seen && m.by === other && m.move.t === 'k' && r.state.kelp[m.move.c] === other) planted.add(m.move.c);
  return { cells, kelp: planted.size };
}

/** Safe cells opened by each partner: [me, partner]. */
export function openedShare(state: PoolState): [number, number] {
  let a = 0;
  let b = 0;
  for (let i = 0; i < state.open.length; i++) {
    if (!state.open[i]) continue;
    if (state.openedBy[i] === 2) b++;
    else a++;
  }
  return [a, b];
}

/** True when each partner woke at least one urchin (picks the kinder wash-out line after an offline merge). */
export function bothWoke(r: Replayed, moves: readonly LoggedMove[]): boolean {
  const author = new Map(moves.map((m) => [m.id, m.by]));
  const who = new Set<Who | undefined>();
  r.state.ouch.forEach((o, cell) => {
    if (o) who.add(author.get(r.openedAt[cell] ?? ''));
  });
  return who.has(1) && who.has(2);
}
