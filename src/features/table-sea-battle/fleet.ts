// Moorings: where a boat of a given length lies, and how a fleet is moved, turned and dealt (spec 4.1, 4.4, 4.5). Pure.
import { WHY } from './content';

export const SIZE = 8;
/** Ketch, sloop, sloop, skiff, skiff: every fleet is in this order. */
export const FLEET = [4, 3, 3, 2, 2] as const;

/** `at` is the bow: the left or top cell. 0 lies along a row, 1 down a column. */
export interface Mooring {
  at: number;
  dir: 0 | 1;
}
export type Fleet = Mooring[];

export function cellsOf(at: number, dir: number, len: number, size: number = SIZE): number[] {
  const step = dir === 1 ? size : 1;
  return Array.from({ length: len }, (_, k) => at + k * step);
}

export function fits(at: number, dir: number, len: number, size: number = SIZE): boolean {
  if (!Number.isInteger(at) || at < 0 || at >= size * size || (dir !== 0 && dir !== 1)) return false;
  const along = dir === 1 ? Math.floor(at / size) : at % size;
  return along + len <= size;
}

/** The first thing wrong with a fleet, as a sentence; null when it can be anchored. */
export function fleetProblem(fleet: unknown, lens: readonly number[] = FLEET, size: number = SIZE): string | null {
  if (!Array.isArray(fleet) || fleet.length !== lens.length) return WHY.five;
  const taken = new Set<number>();
  for (const [i, m] of (fleet as (Partial<Mooring> | null)[]).entries()) {
    if (!m || !fits(m.at as number, m.dir as number, lens[i]!, size)) return WHY.offChart;
  }
  for (const [i, m] of (fleet as Fleet).entries()) {
    for (const c of cellsOf(m.at, m.dir, lens[i]!, size)) {
      if (taken.has(c)) return WHY.shared;
      taken.add(c);
    }
  }
  return null;
}

/** The boat on a cell, or -1. */
export function boatAt(fleet: readonly Mooring[], cell: number, lens: readonly number[] = FLEET, size: number = SIZE): number {
  return fleet.findIndex((m, i) => cellsOf(m.at, m.dir, lens[i]!, size).includes(cell));
}

function inTheWay(fleet: Fleet, i: number, next: Mooring, lens: readonly number[], size: number): number {
  const wanted = new Set(cellsOf(next.at, next.dir, lens[i]!, size));
  return fleet.findIndex((m, j) => j !== i && cellsOf(m.at, m.dir, lens[j]!, size).some((c) => wanted.has(c)));
}

const replaced = (fleet: Fleet, i: number, next: Mooring): Fleet => fleet.map((m, j) => (j === i ? next : m));

/** Where a boat would lie with its `grab`-th cell on `cell`, slid back along its own line until it fits the chart. */
export function slideTo(m: Mooring, len: number, cell: number, grab = 0, size: number = SIZE): Mooring {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const clamp = (v: number): number => Math.min(size - len, Math.max(0, v - grab));
  return { at: m.dir === 1 ? clamp(row) * size + col : row * size + clamp(col), dir: m.dir };
}

/** The new fleet, or the index of the boat that is in the way. */
export function moveBoat(fleet: Fleet, i: number, cell: number, grab = 0, lens: readonly number[] = FLEET, size: number = SIZE): Fleet | number {
  const next = slideTo(fleet[i]!, lens[i]!, cell, grab, size);
  const blocker = inTheWay(fleet, i, next, lens, size);
  return blocker >= 0 ? blocker : replaced(fleet, i, next);
}

/** Turns a boat around its bow cell, sliding it back until it fits. Null when there is no room at all. */
export function turnBoat(fleet: Fleet, i: number, lens: readonly number[] = FLEET, size: number = SIZE): Fleet | null {
  const { at: bow, dir: was } = fleet[i]!;
  const len = lens[i]!;
  const dir = was === 1 ? 0 : 1;
  const step = dir === 1 ? size : 1;
  const back = dir === 1 ? Math.floor(bow / size) : bow % size;
  for (let k = 0; k < len && k <= back; k++) {
    const next: Mooring = { at: bow - k * step, dir };
    if (fits(next.at, dir, len, size) && inTheWay(fleet, i, next, lens, size) < 0) return replaced(fleet, i, next);
  }
  return null;
}

/** A fair draw among all free moorings, boat by boat. `draw(max)` returns a whole number below `max`. */
export function randomFleet(draw: (max: number) => number, lens: readonly number[] = FLEET, size: number = SIZE): Fleet {
  for (;;) {
    const taken = new Set<number>();
    const fleet: Fleet = [];
    for (const len of lens) {
      const options: Mooring[] = [];
      for (const dir of [0, 1] as const) {
        for (let at = 0; at < size * size; at++) {
          if (fits(at, dir, len, size) && !cellsOf(at, dir, len, size).some((c) => taken.has(c))) options.push({ at, dir });
        }
      }
      if (!options.length) break;
      const mooring = options[draw(options.length)]!;
      fleet.push(mooring);
      for (const c of cellsOf(mooring.at, mooring.dir, len, size)) taken.add(c);
    }
    if (fleet.length === lens.length) return fleet;
  }
}

/** A suggestion for the member's own chart. Not from the match seed, so nobody can work it out. */
export const suggestedFleet = (): Fleet => randomFleet((max) => Math.floor(Math.random() * max));

const two = (n: number): string => n.toString(36).padStart(2, '0');
/** Ten characters: `at × 2 + dir` for each boat. */
export const fleetCode = (fleet: Fleet): string => fleet.map((m) => two(m.at * 2 + m.dir)).join('');
