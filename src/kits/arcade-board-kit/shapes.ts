// Driftwood shapes: the arcade's named polyomino library, with rotation, fit tests and placement search.
// Pure integer maths. The cell lists and the rotation rule are a wire contract between two phones — a
// change that alters an output for an existing input is breaking and is never made in place.
//
// Normal form: cells are [col, row] integers (rows grow downward), translated so the smallest col and the
// smallest row are 0, sorted by row then col, frozen. Pieces rotate but never flip, so mirror pairs
// (hook/crook, zig/zag, keg/cask, oar/rudder) are separate shapes.

import { type GridSize } from './grid';
import { type PlankTone } from './palette';

export type ShapeId =
  | 'pearl' | 'stub' | 'twig' | 'elbow'
  | 'plank' | 'crate' | 'tee' | 'hook' | 'crook' | 'zig' | 'zag'
  | 'spar' | 'brace' | 'capstan' | 'keg' | 'cask' | 'cradle' | 'mallet' | 'oar' | 'rudder' | 'steps';

export type Turns = 0 | 1 | 2 | 3;

export interface Shape {
  /** A ShapeId for library shapes. */
  id: string;
  /** Display name, e.g. 'Elbow'. */
  name: string;
  /** [col, row]; normalised (see the note at the top of this file). */
  cells: ReadonlyArray<readonly [number, number]>;
  /** Clockwise quarter turns from the library form. */
  turns: Turns;
}

type Cell = readonly [number, number];

function normalise(cells: ReadonlyArray<Cell>): ReadonlyArray<Cell> {
  let minC = Infinity;
  let minR = Infinity;
  for (const [c, r] of cells) {
    if (c < minC) minC = c;
    if (r < minR) minR = r;
  }
  const out: Cell[] = cells.map(([c, r]) => Object.freeze([c - minC, r - minR] as const));
  out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return Object.freeze(out);
}

function validCells(cells: ReadonlyArray<Cell>): string | null {
  if (!Array.isArray(cells) || cells.length < 1 || cells.length > 9) return 'a shape has 1 to 9 cells';
  const seen = new Set<string>();
  for (const cell of cells) {
    if (!Array.isArray(cell) || cell.length !== 2 || !Number.isInteger(cell[0]) || !Number.isInteger(cell[1])) {
      return 'every cell is a pair of integers [col, row]';
    }
    const key = `${cell[0]},${cell[1]}`;
    if (seen.has(key)) return `cell ${key} is listed twice`;
    seen.add(key);
  }
  return null;
}

function freezeShape(id: string, name: string, cells: ReadonlyArray<Cell>, turns: Turns): Shape {
  return Object.freeze({ id, name, cells: normalise(cells), turns });
}

/** Build a custom shape: validates (1 to 9 cells, no duplicates, integers), normalises, freezes. */
export function makeShape(id: string, name: string, cells: ReadonlyArray<readonly [number, number]>): Shape {
  const problem = validCells(cells);
  if (problem) throw new RangeError(`makeShape('${id}'): ${problem}`);
  return freezeShape(id, name, cells, 0);
}

function lib(id: ShapeId, name: string, spec: string): Shape {
  const cells = spec.split(' ').map((pair) => {
    const [c, r] = pair.split(',');
    return [Number(c), Number(r)] as const;
  });
  return freezeShape(id, name, cells, 0);
}

/** The 21 library shapes, all at turns 0. Frozen. */
export const DRIFTWOOD_SHAPES: Readonly<Record<ShapeId, Shape>> = Object.freeze({
  pearl: lib('pearl', 'Pearl', '0,0'),
  stub: lib('stub', 'Stub', '0,0 1,0'),
  twig: lib('twig', 'Twig', '0,0 1,0 2,0'),
  elbow: lib('elbow', 'Elbow', '0,0 0,1 1,1'),
  plank: lib('plank', 'Plank', '0,0 1,0 2,0 3,0'),
  crate: lib('crate', 'Crate', '0,0 1,0 0,1 1,1'),
  tee: lib('tee', 'Tee', '0,0 1,0 2,0 1,1'),
  hook: lib('hook', 'Hook', '0,0 0,1 0,2 1,2'),
  crook: lib('crook', 'Crook', '1,0 1,1 0,2 1,2'),
  zig: lib('zig', 'Zig', '1,0 2,0 0,1 1,1'),
  zag: lib('zag', 'Zag', '0,0 1,0 1,1 2,1'),
  spar: lib('spar', 'Spar', '0,0 1,0 2,0 3,0 4,0'),
  brace: lib('brace', 'Brace', '0,0 0,1 0,2 1,2 2,2'),
  capstan: lib('capstan', 'Capstan', '1,0 0,1 1,1 2,1 1,2'),
  keg: lib('keg', 'Keg', '0,0 1,0 0,1 1,1 0,2'),
  cask: lib('cask', 'Cask', '0,0 1,0 0,1 1,1 1,2'),
  cradle: lib('cradle', 'Cradle', '0,0 2,0 0,1 1,1 2,1'),
  mallet: lib('mallet', 'Mallet', '0,0 1,0 2,0 1,1 1,2'),
  oar: lib('oar', 'Oar', '0,0 0,1 0,2 0,3 1,3'),
  rudder: lib('rudder', 'Rudder', '1,0 1,1 1,2 0,3 1,3'),
  steps: lib('steps', 'Steps', '0,0 0,1 1,1 1,2 2,2'),
});

const STACKER: readonly ShapeId[] = Object.freeze([
  'twig', 'elbow', 'plank', 'crate', 'tee', 'hook', 'crook', 'zig', 'zag',
] as const);
const FIVES: readonly ShapeId[] = Object.freeze([
  'spar', 'brace', 'capstan', 'keg', 'cask', 'cradle', 'mallet', 'oar', 'rudder', 'steps',
] as const);
const UP_TO_FOUR: readonly ShapeId[] = Object.freeze(['pearl', 'stub', ...STACKER] as const);

/** Ready-made id lists. `stacker` is the nine 3- and 4-cell shapes. */
export const SHAPE_SETS: Readonly<{
  stacker: readonly ShapeId[];
  upToFour: readonly ShapeId[];
  fives: readonly ShapeId[];
  all: readonly ShapeId[];
}> = Object.freeze({
  stacker: STACKER,
  upToFour: UP_TO_FOUR,
  fives: FIVES,
  all: Object.freeze([...UP_TO_FOUR, ...FIVES]),
});

/** Default plank tone per library shape (features may ignore it). */
export const SHAPE_TONE: Readonly<Record<ShapeId, PlankTone>> = Object.freeze({
  pearl: 'pearl', stub: 'drift', twig: 'pale', elbow: 'moss',
  plank: 'honey', crate: 'russet', tee: 'drift', hook: 'honey', crook: 'pale', zig: 'moss', zag: 'tar',
  spar: 'honey', brace: 'russet', capstan: 'tar', keg: 'russet', cask: 'drift', cradle: 'pale', mallet: 'moss',
  oar: 'honey', rudder: 'pale', steps: 'tar',
});

/** Bounding box in cells. */
export function shapeSize(shape: Shape): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (const [c, r] of shape.cells) {
    if (c + 1 > w) w = c + 1;
    if (r + 1 > h) h = r + 1;
  }
  return { w, h };
}

function turnOnce(cells: ReadonlyArray<Cell>): Cell[] {
  let h = 0;
  for (const [, r] of cells) if (r + 1 > h) h = r + 1;
  // One clockwise quarter turn maps [c, r] to [h - 1 - r, c].
  return cells.map(([c, r]) => [h - 1 - r, c] as const);
}

// Library rotations are built once and shared: the same call returns the same frozen object.
const rotations = new Map<Shape, readonly [Shape, Shape, Shape, Shape]>();
const quartetOf = new Map<Shape, { all: readonly [Shape, Shape, Shape, Shape]; at: number }>();

function libraryQuartet(base: Shape): readonly [Shape, Shape, Shape, Shape] {
  let all = rotations.get(base);
  if (!all) {
    const r1 = freezeShape(base.id, base.name, turnOnce(base.cells), 1);
    const r2 = freezeShape(base.id, base.name, turnOnce(r1.cells), 2);
    const r3 = freezeShape(base.id, base.name, turnOnce(r2.cells), 3);
    all = [base, r1, r2, r3];
    rotations.set(base, all);
    all.forEach((shape, at) => quartetOf.set(shape, { all: all!, at }));
  }
  return all;
}

function isLibraryBase(shape: Shape): boolean {
  return (DRIFTWOOD_SHAPES as Record<string, Shape | undefined>)[shape.id] === shape;
}

/**
 * Clockwise by `quarterTurns` (any integer; negatives turn counter-clockwise). The result is normalised.
 * For library shapes the result is memoised and frozen: the same call returns the same object.
 */
export function rotateShape(shape: Shape, quarterTurns: number): Shape {
  const q = (((Math.trunc(quarterTurns) || 0) % 4) + 4) % 4;
  if (isLibraryBase(shape)) libraryQuartet(shape);
  const known = quartetOf.get(shape);
  if (known) return known.all[(known.at + q) % 4]!;
  if (q === 0) return shape;
  let cells: ReadonlyArray<Cell> = shape.cells;
  for (let i = 0; i < q; i++) cells = turnOnce(cells);
  return freezeShape(shape.id, shape.name, cells, ((shape.turns + q) % 4) as Turns);
}

/** rotateShape(DRIFTWOOD_SHAPES[id], turns). */
export function shapeAt(id: ShapeId, turns = 0): Shape {
  const base = DRIFTWOOD_SHAPES[id];
  if (!base) throw new RangeError(`shapeAt: unknown shape '${String(id)}'`);
  return rotateShape(base, turns);
}

/** Canonical string of the cell set ('0,0;1,0;1,1'); equal keys mean identical footprints. */
export function shapeKey(shape: Shape): string {
  return keyOf(shape.cells);
}

function keyOf(cells: ReadonlyArray<Cell>): string {
  let key = '';
  for (let i = 0; i < cells.length; i++) key += `${i ? ';' : ''}${cells[i]![0]},${cells[i]![1]}`;
  return key;
}

/** The 1, 2 or 4 orientations that differ as cell sets, starting with the given one. */
export function distinctRotations(shape: Shape): Shape[] {
  const out: Shape[] = [];
  const keys = new Set<string>();
  for (let q = 0; q < 4; q++) {
    const turned = rotateShape(shape, q);
    const key = shapeKey(turned);
    if (!keys.has(key)) {
      keys.add(key);
      out.push(turned);
    }
  }
  return out;
}

let footprints: Map<string, { id: ShapeId; turns: Turns }> | null = null;

/**
 * Which library shape (and turn) has this footprint, matching up to rotation but never mirroring.
 * `cells` are [col, row] with rows growing downward, in any order and any offset. null when none matches.
 */
export function findLibraryShape(
  cells: ReadonlyArray<readonly [number, number]>,
): { id: ShapeId; turns: Turns } | null {
  if (validCells(cells)) return null;
  if (!footprints) {
    footprints = new Map();
    for (const id of SHAPE_SETS.all) {
      for (const turned of distinctRotations(DRIFTWOOD_SHAPES[id])) {
        const key = shapeKey(turned);
        if (!footprints.has(key)) footprints.set(key, { id, turns: turned.turns });
      }
    }
  }
  const found = footprints.get(keyOf(normalise(cells)));
  return found ? { id: found.id, turns: found.turns } : null;
}

/** Anchor correction that keeps a rotated piece visually centred: add this to the anchor (col, row). */
export function rotationShift(before: Shape, after: Shape): { dc: number; dr: number } {
  const b = shapeSize(before);
  const a = shapeSize(after);
  return { dc: Math.floor((b.w - a.w) / 2), dr: Math.floor((b.h - a.h) / 2) };
}

/** True when every cell of the shape, placed with its box top-left at (col, row), is in bounds and free. */
export function fitsAt(
  g: GridSize,
  shape: Shape,
  col: number,
  row: number,
  isFree: (index: number) => boolean,
): boolean {
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
  const cells = shape.cells;
  for (let i = 0; i < cells.length; i++) {
    const c = col + cells[i]![0];
    const r = row + cells[i]![1];
    if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return false;
    if (!isFree(r * g.cols + c)) return false;
  }
  return true;
}

/**
 * Indices the shape covers at (col, row), in the shape's cell order. Cells outside the grid are omitted
 * (useful for drawing a partly off-board ghost); use fitsAt as the legality gate.
 */
export function shapeCellsAt(g: GridSize, shape: Shape, col: number, row: number): number[] {
  const out: number[] = [];
  if (!Number.isInteger(col) || !Number.isInteger(row)) return out;
  const cells = shape.cells;
  for (let i = 0; i < cells.length; i++) {
    const c = col + cells[i]![0];
    const r = row + cells[i]![1];
    if (c >= 0 && r >= 0 && c < g.cols && r < g.rows) out.push(r * g.cols + c);
  }
  return out;
}

/**
 * All legal placements in scan order: orientation (distinctRotations order, so turns ascending for a
 * library shape; only the given orientation when `allowRotation` is false), then row, then col, up to
 * `limit`. `turns` is the placed orientation's own `turns` value — `rotateShape(shape, turns - shape.turns)`.
 */
export function findPlacements(
  g: GridSize,
  shape: Shape,
  isFree: (index: number) => boolean,
  allowRotation: boolean,
  limit = Infinity,
): Array<{ col: number; row: number; turns: Turns }> {
  const out: Array<{ col: number; row: number; turns: Turns }> = [];
  if (!(limit > 0)) return out;
  const options = allowRotation ? distinctRotations(shape) : [shape];
  for (const option of options) {
    const { w, h } = shapeSize(option);
    for (let row = 0; row <= g.rows - h; row++) {
      for (let col = 0; col <= g.cols - w; col++) {
        if (fitsAt(g, option, col, row, isFree)) {
          out.push({ col, row, turns: option.turns });
          if (out.length >= limit) return out;
        }
      }
    }
  }
  return out;
}

/** True when at least one legal placement exists. */
export function anyPlacement(
  g: GridSize,
  shape: Shape,
  isFree: (index: number) => boolean,
  allowRotation: boolean,
): boolean {
  return findPlacements(g, shape, isFree, allowRotation, 1).length > 0;
}
