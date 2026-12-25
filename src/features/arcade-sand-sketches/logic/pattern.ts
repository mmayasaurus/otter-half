// The Tide Pattern generator (spec 4.8): pure and integer-only, so both phones build the same puzzle from a seed.
// The order of the random draws is part of the rules. Change it only together with RULES_VERSION.
import { rng } from '@/core/gamekit';
import type { SeaTokenId } from '@/kits/arcade-board-kit';
import { FALLBACK_PATTERNS } from '../content/fallbackPatterns';
import { cluesOf, countTraced, lineOf, maskOfArt, type Clues } from './clues';
import { PATTERN_FILL, PATTERN_MAX_ATTEMPTS, PATTERN_ROUNDS, PATTERN_SIZE } from './constants';
import { solveGrid } from './solver';

export type Symmetry = 'mirror' | 'flip' | 'turn' | 'quad';
export interface Pattern {
  size: 10; mask: Uint8Array; clues: Clues; sym: Symmetry; rounds: number; attempts: number; fallback: boolean;
}

const N = PATTERN_SIZE;
const SYMMETRIES: readonly Symmetry[] = ['mirror', 'mirror', 'flip', 'turn', 'quad'];

/** Every grain that must match grain `i`, itself included, ascending. */
export function orbit(sym: Symmetry, i: number): number[] {
  const r = Math.floor(i / N);
  const c = i % N;
  const at = (row: number, col: number): number => row * N + col;
  const cells = [i];
  if (sym === 'mirror' || sym === 'quad') cells.push(at(r, 9 - c));
  if (sym === 'flip' || sym === 'quad') cells.push(at(9 - r, c));
  if (sym === 'turn' || sym === 'quad') cells.push(at(9 - r, 9 - c));
  return [...new Set(cells)].sort((a, b) => a - b);
}

/** Enough traced, not too much, and at most two lines that give themselves away completely. */
export function shapeOk(mask: Uint8Array): boolean {
  const traced = countTraced(mask);
  if (traced < PATTERN_FILL[0] || traced > PATTERN_FILL[1]) return false;
  let flat = 0;
  for (let i = 0; i < N; i++) {
    for (const axis of ['row', 'col'] as const) {
      const n = countTraced(lineOf(mask, N, axis, i));
      if (n === 0 || n === N) flat++;
    }
  }
  return flat <= 2;
}

function smooth(g0: Uint8Array): Uint8Array {
  return g0.map((own, i) => {
    const r = Math.floor(i / N);
    const c = i % N;
    let near = 0;
    for (let y = Math.max(0, r - 1); y <= Math.min(N - 1, r + 1); y++) {
      for (let x = Math.max(0, c - 1); x <= Math.min(N - 1, c + 1); x++) near += g0[y * N + x]!;
    }
    return near >= 5 ? 1 : near <= 2 ? 0 : own;
  });
}

export function generatePattern(seed: number): Pattern {
  const R = rng(seed).fork('pattern');
  for (let attempt = 1; attempt <= PATTERN_MAX_ATTEMPTS; attempt++) {
    const sym = SYMMETRIES[R.int(0, 4)]!;
    const g0 = new Uint8Array(N * N);
    for (let i = 0; i < g0.length; i++) {
      const cells = orbit(sym, i);
      if (cells[0] !== i) continue;
      const v = R.int(0, 99) < 50 ? 1 : 0;
      for (const k of cells) g0[k] = v;
    }
    const mask = smooth(g0);
    if (!shapeOk(mask)) continue;
    let clues = cluesOf(mask, N);
    let result = solveGrid(N, clues);
    for (let repairs = 0; result.status === 'stuck' && repairs < 4; repairs++) {
      const u = result.unknown[R.int(0, result.unknown.length - 1)]!;
      const v = mask[u] ? 0 : 1;
      for (const k of orbit(sym, u)) mask[k] = v;
      if (!shapeOk(mask)) break;
      clues = cluesOf(mask, N);
      result = solveGrid(N, clues);
    }
    if (result.status !== 'solved' || !shapeOk(mask)) continue;
    if (result.rounds < PATTERN_ROUNDS[0] || result.rounds > PATTERN_ROUNDS[1]) continue;
    return { size: 10, mask, clues, sym, rounds: result.rounds, attempts: attempt, fallback: false };
  }
  const spare = FALLBACK_PATTERNS[seed % FALLBACK_PATTERNS.length]!;
  const mask = maskOfArt(spare.art);
  const clues = cluesOf(mask, N);
  const solved = solveGrid(N, clues);
  return {
    size: 10, mask, clues, sym: spare.sym, rounds: solved.status === 'solved' ? solved.rounds : 0,
    attempts: PATTERN_MAX_ATTEMPTS, fallback: true,
  };
}

export const PATTERN_PAIRS: ReadonlyArray<readonly [SeaTokenId, SeaTokenId]> = [
  ['teal', 'sun'], ['coral', 'amber'], ['cobalt', 'rose'], ['violet', 'amber'], ['moss', 'sun'],
];

/** The two-tone rings of a pattern: a colour index (0 or 1) per grain, following every symmetry. */
export function patternRing(i: number): 0 | 1 {
  const r = Math.floor(i / N);
  const c = i % N;
  return ((Math.min(r, 9 - r) + Math.min(c, 9 - c)) % 2) as 0 | 1;
}

export function patternPair(seed: number): readonly [SeaTokenId, SeaTokenId] {
  return PATTERN_PAIRS[seed % PATTERN_PAIRS.length]!;
}
