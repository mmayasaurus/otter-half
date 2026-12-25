// The Tidestack piece set: nine driftwood shapes of three and four cells, plus the one-cell pearl.
// This table is rules data. Never change the cells without bumping RULES_VERSION.
//
// A piece lives in an N×N box; (x, y) are box coordinates with y UP. State 0 is the spawn orientation and
// state k is state 0 turned k quarter-turns clockwise: one clockwise turn maps (x, y) to (y, N - 1 - x).
// On the board a piece is { kind, rot, x, y } where (x, y) is the stack coordinate of the box's bottom-left
// corner; it may be outside the grid as long as every cell is free.

import { COLS, ROWS, TIDE_MAX, VISIBLE_ROWS } from './rules';

export type PieceKind =
  | 'twig' | 'elbow' | 'plank' | 'crate' | 'cleat' | 'hook' | 'boot' | 'swash' | 'backwash' | 'pearl';

export type Rot = 0 | 1 | 2 | 3;

export interface Piece {
  kind: PieceKind;
  rot: Rot;
  x: number;
  y: number;
}

/** Tone names are the board kit's PlankTone names; index 0 means "empty cell". */
export const TONES = ['', 'pale', 'honey', 'drift', 'moss', 'russet', 'tar', 'pearl'] as const;
export type ToneName = Exclude<(typeof TONES)[number], ''>;
export const PEARL_TONE = 7;

interface PieceDef {
  n: number;
  tone: number;
  cells: ReadonlyArray<readonly [number, number]>;
}

const DEFS: Readonly<Record<PieceKind, PieceDef>> = {
  twig: { n: 3, tone: 1, cells: [[0, 1], [1, 1], [2, 1]] },
  elbow: { n: 2, tone: 1, cells: [[0, 0], [0, 1], [1, 0]] },
  plank: { n: 4, tone: 2, cells: [[0, 2], [1, 2], [2, 2], [3, 2]] },
  crate: { n: 2, tone: 3, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  cleat: { n: 3, tone: 4, cells: [[0, 1], [1, 1], [2, 1], [1, 2]] },
  hook: { n: 3, tone: 5, cells: [[0, 2], [0, 1], [1, 1], [2, 1]] },
  boot: { n: 3, tone: 5, cells: [[2, 2], [0, 1], [1, 1], [2, 1]] },
  swash: { n: 3, tone: 6, cells: [[1, 2], [2, 2], [0, 1], [1, 1]] },
  backwash: { n: 3, tone: 6, cells: [[0, 2], [1, 2], [1, 1], [2, 1]] },
  pearl: { n: 1, tone: PEARL_TONE, cells: [[0, 0]] },
};

/** Canonical order, used by the bag. The pearl is not part of it. */
export const BAG_KINDS: readonly PieceKind[] = [
  'twig', 'elbow', 'plank', 'crate', 'cleat', 'hook', 'boot', 'swash', 'backwash',
];
/** Every kind; a kind's index here is its wire index (mini-views, hashes). */
export const ALL_KINDS: readonly PieceKind[] = [...BAG_KINDS, 'pearl'];
const KIND_INDEX = new Map<PieceKind, number>(ALL_KINDS.map((k, i) => [k, i]));

export function kindIndex(kind: PieceKind): number {
  return KIND_INDEX.get(kind) ?? 0;
}
export function kindAt(index: number): PieceKind | null {
  return ALL_KINDS[index] ?? null;
}
export function isPieceKind(value: unknown): value is PieceKind {
  return typeof value === 'string' && KIND_INDEX.has(value as PieceKind);
}

export function boxSize(kind: PieceKind): number {
  return DEFS[kind].n;
}
export function toneOf(kind: PieceKind): number {
  return DEFS[kind].tone;
}

function turn(cells: ReadonlyArray<readonly [number, number]>, n: number): Array<readonly [number, number]> {
  return cells.map(([x, y]) => [y, n - 1 - x] as const);
}

/** STATES[kind][rot] is a flat [x0, y0, x1, y1, …] list of box coordinates. Precomputed once. */
const STATES: Readonly<Record<PieceKind, readonly (readonly number[])[]>> = (() => {
  const out = {} as Record<PieceKind, readonly (readonly number[])[]>;
  for (const kind of ALL_KINDS) {
    const def = DEFS[kind];
    const states: number[][] = [];
    let cur: ReadonlyArray<readonly [number, number]> = def.cells;
    for (let r = 0; r < 4; r++) {
      states.push(cur.flatMap(([x, y]) => [x, y]));
      cur = turn(cur, def.n);
    }
    out[kind] = states;
  }
  return out;
})();

/** Box coordinates of a kind in a rotation state, flat [x0, y0, x1, y1, …]. Do not mutate. */
export function cellsOf(kind: PieceKind, rot: number): readonly number[] {
  return STATES[kind][rot & 3];
}

/** Highest box y of the spawn orientation. */
function spawnTop(kind: PieceKind): number {
  const cells = STATES[kind][0];
  let top = 0;
  for (let i = 1; i < cells.length; i += 2) if (cells[i] > top) top = cells[i];
  return top;
}

/** A position is free when it is inside the 8×16 grid and the cell is empty. */
export function isFree(grid: Uint8Array, col: number, row: number): boolean {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS && grid[row * COLS + col] === 0;
}

/** True when every cell of the piece at (x, y) in state `rot` is free. */
export function fits(grid: Uint8Array, kind: PieceKind, rot: number, x: number, y: number): boolean {
  const cells = STATES[kind][rot & 3];
  for (let i = 0; i < cells.length; i += 2) {
    const col = x + cells[i];
    const row = y + cells[i + 1];
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS || grid[row * COLS + col] !== 0) return false;
  }
  return true;
}

/** A piece is grounded when it cannot move down one row. */
export function isGrounded(grid: Uint8Array, p: Piece): boolean {
  return !fits(grid, p.kind, p.rot, p.x, p.y - 1);
}

/** The y the piece would rest at if dropped straight down. */
export function dropY(grid: Uint8Array, p: Piece): number {
  let y = p.y;
  while (fits(grid, p.kind, p.rot, p.x, y - 1)) y -= 1;
  return y;
}

/** Shift one column (dx = -1 or +1). Mutates the piece; returns whether it moved. */
export function tryShift(grid: Uint8Array, p: Piece, dx: number): boolean {
  if (!fits(grid, p.kind, p.rot, p.x + dx, p.y)) return false;
  p.x += dx;
  return true;
}

/** Move down one row. Mutates the piece; returns whether it moved. */
export function tryStepDown(grid: Uint8Array, p: Piece): boolean {
  if (!fits(grid, p.kind, p.rot, p.x, p.y - 1)) return false;
  p.y -= 1;
  return true;
}

export type RotateResult = 'none' | 'plain' | 'wall' | 'floor';

/** The nudge offsets tried in order for a rotation. `s` is -1 for clockwise, +1 for counter-clockwise. */
export function nudgeOffsets(kind: PieceKind, s: number): ReadonlyArray<readonly [number, number]> {
  const wide: Array<readonly [number, number]> = kind === 'plank' ? [[2 * s, 0], [-2 * s, 0]] : [];
  return [[0, 0], [s, 0], [-s, 0], ...wide, [0, 1], [s, 1], [-s, 1]];
}

const NUDGES: Readonly<Record<'plank' | 'other', Readonly<Record<'cw' | 'ccw', ReadonlyArray<readonly [number, number]>>>>> = {
  plank: { cw: nudgeOffsets('plank', -1), ccw: nudgeOffsets('plank', 1) },
  other: { cw: nudgeOffsets('twig', -1), ccw: nudgeOffsets('twig', 1) },
};

/**
 * Rotate clockwise (dir = +1) or counter-clockwise (dir = -1) with wall and floor nudges.
 * Mutates the piece. Returns 'none' when nothing happened, otherwise which kind of offset was taken.
 * Floor nudges (dy = +1) are tried only when `allowFloor` is true.
 */
export function tryRotate(grid: Uint8Array, p: Piece, dir: 1 | -1, allowFloor: boolean): RotateResult {
  if (p.kind === 'crate' || p.kind === 'pearl') return 'none';
  const rot = ((p.rot + dir + 4) & 3) as Rot;
  const table = NUDGES[p.kind === 'plank' ? 'plank' : 'other'][dir === 1 ? 'cw' : 'ccw'];
  for (let i = 0; i < table.length; i++) {
    const dx = table[i][0];
    const dy = table[i][1];
    if (dy !== 0 && !allowFloor) continue;
    if (fits(grid, p.kind, rot, p.x + dx, p.y + dy)) {
      p.rot = rot;
      p.x += dx;
      p.y += dy;
      return dy !== 0 ? 'floor' : dx !== 0 ? 'wall' : 'plain';
    }
  }
  return 'none';
}

/** Spawn column of a kind's box. */
export function spawnX(kind: PieceKind): number {
  return Math.floor((COLS - DEFS[kind].n) / 2);
}

/**
 * The spawn position: state 0, centred, the highest cell on screen row 13. If that is blocked the piece
 * tries one and two rows higher. Returns null when all three are blocked (a wash-over).
 */
export function spawnPiece(grid: Uint8Array, kind: PieceKind, tide: number): Piece | null {
  const x = spawnX(kind);
  const base = VISIBLE_ROWS - 1 - spawnTop(kind) - Math.min(TIDE_MAX, Math.max(0, tide));
  for (let dy = 0; dy <= 2; dy++) {
    if (fits(grid, kind, 0, x, base + dy)) return { kind, rot: 0, x, y: base + dy };
  }
  return null;
}

/** Grid indices the piece covers (cells outside the grid are skipped). */
export function pieceIndices(p: Piece): number[] {
  const cells = STATES[p.kind][p.rot & 3];
  const out: number[] = [];
  for (let i = 0; i < cells.length; i += 2) {
    const col = p.x + cells[i];
    const row = p.y + cells[i + 1];
    if (col >= 0 && col < COLS && row >= 0 && row < ROWS) out.push(row * COLS + col);
  }
  return out;
}

/** Number of orientations that differ as cell sets (1, 2 or 4). */
export function distinctStates(kind: PieceKind): number {
  const keys = new Set<string>();
  for (let r = 0; r < 4; r++) {
    const cells = STATES[kind][r];
    const pairs: Array<[number, number]> = [];
    let minX = 9;
    let minY = 9;
    for (let i = 0; i < cells.length; i += 2) {
      pairs.push([cells[i], cells[i + 1]]);
      if (cells[i] < minX) minX = cells[i];
      if (cells[i + 1] < minY) minY = cells[i + 1];
    }
    keys.add(pairs.map(([x, y]) => `${x - minX},${y - minY}`).sort().join(';'));
  }
  return keys.size;
}

/** Bounding-box-normalised [x, y] cells of state 0 with y up (for previews and the kit cross-check). */
export function footprint(kind: PieceKind, rot = 0): Array<[number, number]> {
  const cells = STATES[kind][rot & 3];
  let minX = 9;
  let minY = 9;
  for (let i = 0; i < cells.length; i += 2) {
    if (cells[i] < minX) minX = cells[i];
    if (cells[i + 1] < minY) minY = cells[i + 1];
  }
  const out: Array<[number, number]> = [];
  for (let i = 0; i < cells.length; i += 2) out.push([cells[i] - minX, cells[i + 1] - minY]);
  return out;
}
