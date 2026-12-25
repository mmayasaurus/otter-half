// The bundle table: thirteen driftwood families, their 39 orientations and the two pile recipes.
// Codes 1..39 are stored in documents, so this table is a wire contract (bundles.test.ts freezes it).
// Any change here needs a RULES_VERSION bump.
import type { PlankTone, Shape } from '@/kits/arcade-board-kit';

export const RULES_VERSION = 1;

export type FamilyId =
  | 'peg' | 'twig' | 'slat' | 'elbow' | 'spar' | 'crate' | 'hook' | 'tiller' | 'zig'
  | 'beam' | 'knee' | 'thwart' | 'crossbrace';

export type RecipeId = 'standard' | 'choppy';

export type Cell = readonly [number, number]; // [col, row]

interface FamilyDef {
  id: FamilyId;
  name: string;
  base: readonly Cell[];
  tone: PlankTone;
}

/** Table order is code order. */
export const FAMILIES: readonly FamilyDef[] = [
  { id: 'peg', name: 'Peg', base: [[0, 0]], tone: 'pearl' },
  { id: 'twig', name: 'Twig', base: [[0, 0], [1, 0]], tone: 'pale' },
  { id: 'slat', name: 'Slat', base: [[0, 0], [1, 0], [2, 0]], tone: 'honey' },
  { id: 'elbow', name: 'Elbow', base: [[0, 0], [0, 1], [1, 1]], tone: 'russet' },
  { id: 'spar', name: 'Spar', base: [[0, 0], [1, 0], [2, 0], [3, 0]], tone: 'drift' },
  { id: 'crate', name: 'Crate', base: [[0, 0], [1, 0], [0, 1], [1, 1]], tone: 'moss' },
  { id: 'hook', name: 'Hook', base: [[0, 0], [0, 1], [0, 2], [1, 2]], tone: 'tar' },
  { id: 'tiller', name: 'Tiller', base: [[0, 0], [1, 0], [2, 0], [1, 1]], tone: 'pale' },
  { id: 'zig', name: 'Zig', base: [[1, 0], [2, 0], [0, 1], [1, 1]], tone: 'russet' },
  { id: 'beam', name: 'Beam', base: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], tone: 'drift' },
  { id: 'knee', name: 'Knee', base: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], tone: 'moss' },
  { id: 'thwart', name: 'Thwart', base: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], tone: 'honey' },
  { id: 'crossbrace', name: 'Crossbrace', base: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], tone: 'pearl' },
];

/** Cell values 1..7 on the deck are indices into this list plus one (cosmetic only). */
export const TONES: readonly PlankTone[] = ['pale', 'honey', 'russet', 'drift', 'moss', 'tar', 'pearl'];

export interface Bundle {
  code: number;
  family: FamilyId;
  name: string;
  cells: readonly Cell[];
  w: number;
  h: number;
  n: number;
  tone: PlankTone;
  /** 1..7, the value written into deck cells. */
  toneIndex: number;
  /** Clockwise quarter turns from the (possibly mirrored) base that first produced this orientation. */
  turns: number;
  mirrored: boolean;
  /** The same bundle as a board-kit Shape, for fitsAt / shapeCellsAt / ShapeIcon. */
  shape: Shape;
}

function normalise(cells: readonly Cell[]): Cell[] {
  let minC = Infinity;
  let minR = Infinity;
  for (const [c, r] of cells) {
    if (c < minC) minC = c;
    if (r < minR) minR = r;
  }
  return cells
    .map(([c, r]) => [c - minC, r - minR] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

function sizeOf(cells: readonly Cell[]): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (const [c, r] of cells) {
    if (c + 1 > w) w = c + 1;
    if (r + 1 > h) h = r + 1;
  }
  return { w, h };
}

/** One clockwise quarter turn: (c, r) in a shape of height h goes to (h - 1 - r, c). */
export function turnCells(cells: readonly Cell[]): Cell[] {
  const { h } = sizeOf(cells);
  return normalise(cells.map(([c, r]) => [h - 1 - r, c] as const));
}

/** Mirror: (c, r) in a shape of width w goes to (w - 1 - c, r). */
export function mirrorCells(cells: readonly Cell[]): Cell[] {
  const { w } = sizeOf(cells);
  return normalise(cells.map(([c, r]) => [w - 1 - c, r] as const));
}

export function cellsKey(cells: readonly Cell[]): string {
  return cells.map(([c, r]) => `${c},${r}`).join(';');
}

function build(): { bundles: Bundle[]; orientations: Record<FamilyId, number[]>; byKey: Map<string, number> } {
  const bundles: Bundle[] = [];
  const orientations = {} as Record<FamilyId, number[]>;
  const byKey = new Map<string, number>();
  let code = 0;
  for (const fam of FAMILIES) {
    const seen = new Set<string>();
    orientations[fam.id] = [];
    for (const mirrored of [false, true]) {
      let cells = mirrored ? mirrorCells(fam.base) : normalise(fam.base);
      for (let turns = 0; turns < 4; turns++) {
        if (turns > 0) cells = turnCells(cells);
        const key = cellsKey(cells);
        if (seen.has(key)) continue;
        seen.add(key);
        code += 1;
        const { w, h } = sizeOf(cells);
        const frozen = Object.freeze(cells.map((c) => Object.freeze(c)));
        bundles[code] = Object.freeze({
          code,
          family: fam.id,
          name: fam.name,
          cells: frozen,
          w,
          h,
          n: cells.length,
          tone: fam.tone,
          toneIndex: TONES.indexOf(fam.tone) + 1,
          turns,
          mirrored,
          shape: Object.freeze({ id: `rw-${code}`, name: fam.name, cells: frozen, turns: 0 as const }),
        });
        orientations[fam.id].push(code);
        byKey.set(`${fam.id}|${key}`, code);
      }
    }
  }
  return { bundles, orientations, byKey };
}

const BUILT = build();

/** Highest bundle code. Codes run 1..BUNDLE_COUNT; 0 means "no bundle". */
export const BUNDLE_COUNT = BUILT.bundles.length - 1;

/** Bundle codes of each family, in orientation order. */
export const ORIENTATIONS: Readonly<Record<FamilyId, readonly number[]>> = BUILT.orientations;

export function isBundleCode(code: unknown): code is number {
  return typeof code === 'number' && Number.isInteger(code) && code >= 1 && code <= BUNDLE_COUNT;
}

export function bundle(code: number): Bundle {
  const b = BUILT.bundles[code];
  if (!b) throw new RangeError(`unknown bundle code ${String(code)}`);
  return b;
}

/** Every bundle, codes ascending. */
export function allBundles(): Bundle[] {
  return BUILT.bundles.slice(1);
}

/** The code of the same bundle after one clockwise quarter turn. Never mirrors. */
export function turnCode(code: number): number {
  const b = bundle(code);
  const next = BUILT.byKey.get(`${b.family}|${cellsKey(turnCells(b.cells))}`);
  if (next === undefined) throw new Error(`turnCode: no orientation after ${code}`);
  return next;
}

/** The codes reachable from `code` by quarter turns, starting with `code` itself (1, 2 or 4 long). */
export function turnCycle(code: number): number[] {
  const out = [code];
  for (let c = turnCode(code); c !== code; c = turnCode(c)) out.push(c);
  return out;
}

/** True when `b` is `a` turned zero or more times. */
export function sameBundleTurned(a: number, b: number): boolean {
  return isBundleCode(a) && isBundleCode(b) && turnCycle(a).includes(b);
}

/** Pile recipes: 18 bundles each, families in table order. */
export const RECIPES: Readonly<Record<RecipeId, ReadonlyArray<readonly [FamilyId, number]>>> = {
  standard: [
    ['peg', 1], ['twig', 2], ['slat', 3], ['elbow', 3], ['spar', 2], ['crate', 2], ['hook', 2], ['tiller', 2],
    ['zig', 1],
  ],
  choppy: [
    ['peg', 1], ['twig', 1], ['slat', 2], ['elbow', 2], ['spar', 2], ['crate', 2], ['hook', 2], ['tiller', 1],
    ['zig', 1], ['beam', 1], ['knee', 1], ['thwart', 1], ['crossbrace', 1],
  ],
};

export const PILE_SIZE = 18;

const LINE_FAMILIES: ReadonlySet<FamilyId> = new Set<FamilyId>(['twig', 'slat', 'spar', 'beam']);

/** "lying flat", "standing", "turned twice", "mirrored, turned once" … for accessible labels. */
export function orientationWords(code: number): string {
  const b = bundle(code);
  if (ORIENTATIONS[b.family].length === 1) return '';
  if (LINE_FAMILIES.has(b.family)) return b.h === 1 ? 'lying flat' : 'standing';
  const turned = ['', 'turned once', 'turned twice', 'turned three times'][b.turns] ?? '';
  if (b.mirrored) return turned ? `mirrored, ${turned}` : 'mirrored';
  return turned || 'as tied';
}

/** "Spar, 4 cells, lying flat" */
export function bundleLabel(code: number): string {
  const b = bundle(code);
  const words = orientationWords(code);
  return `${b.name}, ${b.n} ${b.n === 1 ? 'cell' : 'cells'}${words ? `, ${words}` : ''}`;
}
