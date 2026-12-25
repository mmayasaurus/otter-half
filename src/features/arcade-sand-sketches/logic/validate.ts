// Is a drawing fair, and what is the gentlest fix if not (spec 4.7).
import { cluesOf } from './clues';
import { GIFT_MAX_GIVENS, GIFT_MIN_EMPTY, GIFT_MIN_TRACED } from './constants';
import { gradeOf, solveGrid, type Given, type Grade } from './solver';

export type Validation =
  | { kind: 'thin' }
  | { kind: 'full' }
  | { kind: 'fair'; rounds: number; grade: Grade }
  | { kind: 'stuck'; unknown: number[] };
export interface FlipFix { kind: 'flip'; i: number; to: 0 | 1 }
export interface GivensFix { kind: 'givens'; cells: Given[] }
export interface Repairs { flips: FlipFix[]; givens: GivensFix | null }

function countCheck(mask: Uint8Array): 'thin' | 'full' | null {
  let traced = 0;
  for (const v of mask) traced += v ? 1 : 0;
  if (traced < GIFT_MIN_TRACED) return 'thin';
  return mask.length - traced < GIFT_MIN_EMPTY ? 'full' : null;
}

export function validatePicture(mask: Uint8Array, size: number, givens: readonly Given[] = []): Validation {
  const kind = countCheck(mask);
  if (kind) return { kind };
  const result = solveGrid(size, cluesOf(mask, size), givens);
  if (result.status === 'solved') return { kind: 'fair', rounds: result.rounds, grade: gradeOf(result.rounds) };
  return { kind: 'stuck', unknown: result.status === 'stuck' ? result.unknown : [] };
}

/** Orthogonal neighbours in the order up, left, right, down. */
export function aroundCell(size: number, i: number): number[] {
  const col = i % size;
  return [i - size, col > 0 ? i - 1 : -1, col < size - 1 ? i + 1 : -1, i + size].filter((k) => k >= 0 && k < size * size);
}

const truth = (mask: Uint8Array, i: number): Given => ({ i, v: mask[i] ? 1 : 2 });

/** The search, yielding between solver calls so a screen can spread it over many short slices. */
export function* repairSearch(mask: Uint8Array, size: number): Generator<void, Repairs> {
  const clues = cluesOf(mask, size);
  const base = solveGrid(size, clues);
  if (base.status !== 'stuck') return { flips: [], givens: null };

  const found: Array<FlipFix & { far: number; untidy: number }> = [];
  for (let i = 0; i < mask.length; i++) {
    const flipped = mask.slice();
    flipped[i] = mask[i] ? 0 : 1;
    if (!countCheck(flipped) && solveGrid(size, cluesOf(flipped, size)).status === 'solved') {
      const far = Math.min(...base.unknown.map((u) => Math.max(
        Math.abs((u % size) - (i % size)), Math.abs(Math.floor(u / size) - Math.floor(i / size)),
      )));
      const touching = aroundCell(size, i).filter((k) => mask[k]).length;
      const tidy = mask[i] ? touching <= 1 : touching >= 1;
      found.push({ kind: 'flip', i, to: mask[i] ? 0 : 1, far, untidy: tidy ? 0 : 1 });
    }
    yield;
  }
  found.sort((a, b) => a.far - b.far || a.untidy - b.untidy || a.i - b.i);
  const flips = found.slice(0, 3).map(({ kind, i, to }): FlipFix => ({ kind, i, to }));

  let picked: Given[] = [];
  let unknown = base.unknown;
  while (unknown.length) {
    let best: { given: Given; left: number[] } | null = null;
    for (const u of unknown) {
      const given = truth(mask, u);
      const result = solveGrid(size, clues, [...picked, given]);
      const left = result.status === 'stuck' ? result.unknown : [];
      if (!best || left.length < best.left.length) best = { given, left };
      yield;
    }
    picked.push(best!.given);
    unknown = best!.left;
  }
  for (const last of [...picked].reverse()) {
    const without = picked.filter((g) => g !== last);
    if (solveGrid(size, clues, without).status === 'solved') picked = without;
    yield;
  }
  picked.sort((a, b) => a.i - b.i);
  return { flips, givens: picked.length > GIFT_MAX_GIVENS ? null : { kind: 'givens', cells: picked } };
}

export function suggestRepairs(mask: Uint8Array, size: number): Repairs {
  const search = repairSearch(mask, size);
  for (;;) {
    const step = search.next();
    if (step.done) return step.value;
  }
}

/** The same search in slices of at most 8 ms. Resolves null when `cancelled` turns true. */
export function suggestRepairsSliced(mask: Uint8Array, size: number, cancelled: () => boolean): Promise<Repairs | null> {
  const search = repairSearch(mask, size);
  return new Promise((resolve) => {
    const slice = (): void => {
      if (cancelled()) return resolve(null);
      const until = performance.now() + 8;
      while (performance.now() < until) {
        const step = search.next();
        if (step.done) return resolve(step.value);
      }
      setTimeout(slice, 0);
    };
    setTimeout(slice, 0);
  });
}

/** A one-grain reveal keeps the picture intact, so it goes first; otherwise the one-grain changes do. */
export function orderRepairs(r: Repairs): Array<FlipFix | GivensFix> {
  if (!r.givens) return r.flips;
  return r.givens.cells.length === 1 ? [r.givens, ...r.flips] : [...r.flips, r.givens];
}

/** Put a flip into the ink drawing: an added grain borrows a neighbour's ink, or the current one when it has none. */
export function applyFlip(inks: Uint8Array, size: number, flip: FlipFix, currentInk: number): Uint8Array {
  const next = inks.slice();
  next[flip.i] = flip.to ? (aroundCell(size, flip.i).map((k) => inks[k]!).find((ink) => ink > 0) ?? currentInk) : 0;
  return next;
}
