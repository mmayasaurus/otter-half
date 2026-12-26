import { TRACE_SCORE } from '@/kits/word-kit';
import type { Dictionary, PrefixRange, Word } from '@/kits/word-kit';
import { answerPool } from './answers';
import { GRID_DICE, rollDice } from './dice';
import { byCode, openStream, type Stream } from './stream';
import { isExpected, isShowable, isVowel } from './tiers';
import { GRID_BANDS, GRID_FALLBACK_TRIES, GRID_TRIES } from './tuning';
import type { GridSolution, LetterGrid, Rng } from './types';
import { ForgeError, GEN_VERSION } from './version';

// ── Geometry ────────────────────────────────────────────────────────────────────────────────────────────

/** N, NE, E, SE, S, SW, W, NW as [dRow, dCol]. The order is part of the determinism contract. */
const KING_MOVES = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]] as const;
const neighbourTables = new Map<number, readonly (readonly number[])[]>();

function neighbourTable(size: number): readonly (readonly number[])[] {
  let table = neighbourTables.get(size);
  if (!table) {
    table = Array.from({ length: size * size }, (_, cell) => {
      const row = Math.floor(cell / size);
      const col = cell % size;
      return Object.freeze(KING_MOVES
        .map(([dr, dc]) => [row + dr, col + dc])
        .filter(([r, c]) => r >= 0 && r < size && c >= 0 && c < size)
        .map(([r, c]) => r * size + c));
    });
    neighbourTables.set(size, table);
  }
  return table;
}

/** The up to eight cells touching `cell`, always in the order N, NE, E, SE, S, SW, W, NW. */
export function gridNeighbours(size: number, cell: number): readonly number[] {
  if (!Number.isInteger(size) || size < 1) throw new RangeError(`gridNeighbours: bad size ${size}`);
  const list = neighbourTable(size)[cell];
  if (!list) throw new RangeError(`gridNeighbours: cell ${cell} is not on a ${size}x${size} grid`);
  return list;
}

/** The word a trace spells, or null when the trace is illegal (empty, off the grid, a repeat or a jump). */
export function wordFromPath(grid: LetterGrid, path: readonly number[]): string | null {
  if (path.length === 0) return null;
  const table = neighbourTable(grid.size);
  const used = new Set<number>();
  let word = '';
  for (let i = 0; i < path.length; i++) {
    const cell = path[i];
    if (!table[cell] || used.has(cell)) return null;
    if (i > 0 && !table[path[i - 1]].includes(cell)) return null;
    used.add(cell);
    word += grid.cells[cell];
  }
  return word;
}

// ── Solver ──────────────────────────────────────────────────────────────────────────────────────────────

/** Every base word that can be traced, with one path each. Lexicon words are never listed (spec 2.2). */
export function solveGrid(dict: Dictionary, grid: LetterGrid, minLength: number): GridSolution {
  const { cells } = grid;
  const table = neighbourTable(grid.size);
  const paths = new Map<Word, number[]>();
  const path: number[] = [];

  function visit(cell: number, from: PrefixRange, before: string, used: number) {
    let range = from;
    const chunk = cells[cell];
    for (let i = 0; i < chunk.length; i++) {
      range = dict.extend(range, chunk[i]);
      if (range.lo >= range.hi) return;
    }
    const word = before + chunk;
    path.push(cell);
    if (word.length >= minLength && dict.isComplete(range) && !paths.has(word)) paths.set(word, path.slice());
    const nowUsed = used | (1 << cell);
    for (const next of table[cell]) if (!(nowUsed & (1 << next))) visit(next, range, word, nowUsed);
    path.pop();
  }
  const root = dict.prefix('');
  for (let cell = 0; cell < cells.length; cell++) visit(cell, root, '', 0);

  const all: Word[] = [];
  const common: Word[] = [];
  const denied: Word[] = [];
  let maxScore = 0;
  let maxCommonScore = 0;
  let longestCommon: Word | null = null;
  for (const word of [...paths.keys()].sort(byCode)) {
    if (dict.isDenied(word)) {
      if (word.length >= 4) denied.push(word);
      continue;
    }
    if (!isShowable(dict, word)) continue;
    const score = TRACE_SCORE(word.length);
    all.push(word);
    maxScore += score;
    if (word.length >= 4 && isExpected(dict, word)) {
      common.push(word);
      maxCommonScore += score;
      if (!longestCommon || word.length > longestCommon.length) longestCommon = word;
    }
  }
  return { paths, all, common, maxScore, maxCommonScore, longestCommon, denied };
}

// ── Generator ───────────────────────────────────────────────────────────────────────────────────────────

const VOWEL_CELLS: Readonly<Record<4 | 5, readonly [number, number]>> = { 4: [4, 8], 5: [7, 12] };
const MAX_REPEAT: Readonly<Record<4 | 5, number>> = { 4: 3, 5: 4 };

/** Cheap look at the letters before the solver runs. */
function lettersLookFair(cells: readonly string[], size: 4 | 5): boolean {
  const counts = new Map<string, number>();
  let vowels = 0;
  for (const cell of cells) {
    if (isVowel(cell)) vowels++;
    const n = (counts.get(cell) ?? 0) + 1;
    if (n > MAX_REPEAT[size]) return false;
    counts.set(cell, n);
  }
  const [low, high] = VOWEL_CELLS[size];
  return vowels >= low && vowels <= high;
}

/** 'q' only ever exists as the single cell 'qu', so a plantable word never has a bare q. */
const isPlantable = (word: Word) => !/q(?!u)/.test(word);
const plantPools = new WeakMap<Dictionary, Map<number, readonly Word[]>>();

function plantPool(dict: Dictionary, length: number): readonly Word[] {
  let byLength = plantPools.get(dict);
  if (!byLength) plantPools.set(dict, (byLength = new Map()));
  let pool = byLength.get(length);
  if (!pool) byLength.set(length, (pool = answerPool(dict, length).filter(isPlantable)));
  return pool;
}

const WALK_BUDGET = 2000;

/** A random self-avoiding walk of `steps` cells. */
function randomWalk(stream: Stream, size: 4 | 5, steps: number): number[] {
  const table = neighbourTable(size);
  for (;;) {
    let budget = WALK_BUDGET;
    const path: number[] = [];
    const walk = (cell: number, used: number): boolean => {
      if (budget-- <= 0) return false;
      path.push(cell);
      if (path.length === steps) return true;
      const nowUsed = used | (1 << cell);
      const open = stream.shuffle(table[cell].filter((n) => !(nowUsed & (1 << n))));
      for (const next of open) if (walk(next, nowUsed)) return true;
      path.pop();
      return false;
    };
    if (walk(stream.below(size * size), 0)) return path;
  }
}

/** Lays one long common word along a random path and fills the rest with dice. */
function plantedCells(dict: Dictionary, stream: Stream, size: 4 | 5): string[] {
  const length = size === 4 ? 7 + stream.below(2) : 8;
  const tokens = stream.pick(plantPool(dict, length)).match(/qu|[a-z]/g)!;
  const path = randomWalk(stream, size, tokens.length);
  const cells: string[] = new Array(size * size).fill('');
  path.forEach((cell, i) => { cells[cell] = tokens[i]; });
  const dice = GRID_DICE[size];
  const order = stream.shuffle(dice.map((_, i) => i));
  let next = 0;
  for (let cell = 0; cell < cells.length; cell++) {
    if (!cells[cell]) cells[cell] = dice[order[next++]][stream.below(6)];
  }
  return cells;
}

/** A candidate pool at a glance: what `solveGrid` would say, for the few words generation cares about. */
interface Glance { expected: number; longest: number; denied: boolean }

/**
 * Counting only expected and denied words needs a tree a tenth the size of the dictionary, which is what keeps
 * rejecting twenty pools in a row quick on a phone. Children are stored as 26 slots per node.
 */
interface WordTree { children: Int32Array; kind: Uint8Array; seen: Int32Array; stamp: number }
const EXPECTED = 1;
const DENIED = 2;
const trees = new WeakMap<Dictionary, WordTree>();

/** Built once per dictionary, on first use or by `warmUp`. */
export function wordTree(dict: Dictionary): WordTree {
  const cached = trees.get(dict);
  if (cached) return cached;
  const listed: { word: Word; what: number }[] = [];
  let letters = 0;
  for (let length = 4; length <= dict.maxLength; length++) {
    for (const word of dict.words(length)) {
      const what = dict.isDenied(word) ? DENIED : isExpected(dict, word) ? EXPECTED : 0;
      if (!what) continue;
      listed.push({ word, what });
      letters += length;
    }
  }
  // Every letter needs at most one node, so the arrays are as large as they can ever get from the start.
  const children = new Int32Array((letters + 1) * 26);
  const kind = new Uint8Array(letters + 1);
  let size = 1;
  for (const { word, what } of listed) {
    let node = 0;
    for (let i = 0; i < word.length; i++) {
      const slot = node * 26 + word.charCodeAt(i) - 97;
      if (!children[slot]) children[slot] = size++;
      node = children[slot];
    }
    kind[node] = what;
  }
  const tree = { children: children.slice(0, size * 26), kind: kind.slice(0, size), seen: new Int32Array(size), stamp: 0 };
  trees.set(dict, tree);
  return tree;
}

function glance(tree: WordTree, cells: readonly string[], size: 4 | 5): Glance {
  const { children, kind, seen } = tree;
  const table = neighbourTable(size);
  const stamp = ++tree.stamp;
  const out: Glance = { expected: 0, longest: 0, denied: false };
  const visit = (cell: number, from: number, before: number, used: number) => {
    let node = from;
    const chunk = cells[cell];
    for (let i = 0; i < chunk.length; i++) {
      node = children[node * 26 + chunk.charCodeAt(i) - 97];
      if (!node) return;
    }
    const letters = before + chunk.length;
    if (kind[node] && seen[node] !== stamp) {
      seen[node] = stamp;
      if (kind[node] === DENIED) out.denied = true;
      else {
        out.expected++;
        if (letters > out.longest) out.longest = letters;
      }
    }
    const nowUsed = used | (1 << cell);
    for (const next of table[cell]) if (!(nowUsed & (1 << next))) visit(next, node, letters, nowUsed);
  };
  for (let cell = 0; cell < cells.length; cell++) visit(cell, 0, 0, 0);
  return out;
}

type GridOptions = { size: 4 | 5; minLength: 3 | 4; band?: readonly [number, number]; plantLongWord?: boolean };

/** The generator itself, with the number of candidates it looked at (for calibration). */
export function searchForGrid(dict: Dictionary, rng: Rng, opts: GridOptions): { grid: LetterGrid; tries: number } {
  const { size, minLength } = opts;
  if (size !== 4 && size !== 5) throw new RangeError(`generateGrid: size must be 4 or 5, got ${size}`);
  const [low, high] = opts.band ?? GRID_BANDS[size];
  const tree = wordTree(dict);
  const stream = openStream(rng);
  let best: { cells: string[]; miss: number; long: boolean } | null = null;

  const finish = (cells: string[], relaxed: boolean): LetterGrid => {
    const grid: LetterGrid = { gen: GEN_VERSION, size, cells };
    const { common, all } = solveGrid(dict, grid, minLength);
    grid.stats = { common: common.length, all: all.length };
    if (relaxed) grid.relaxed = true;
    return grid;
  };

  const limit = GRID_TRIES + GRID_FALLBACK_TRIES;
  for (let tries = 1; tries <= limit; tries++) {
    const planted = opts.plantLongWord === true || tries > GRID_TRIES;
    const cells = planted ? plantedCells(dict, stream, size) : rollDice(stream, size);
    if (!lettersLookFair(cells, size)) continue;
    const found = glance(tree, cells, size);
    if (found.denied) continue;
    const miss = Math.max(low - found.expected, found.expected - high, 0);
    const long = found.longest >= 6;
    if (miss === 0 && long) return { grid: finish(cells, false), tries };
    if (!best || miss < best.miss || (miss === best.miss && long && !best.long)) best = { cells, miss, long };
  }
  if (!best) throw new ForgeError('exhausted', 'generateGrid: every candidate pool held a denied word');
  return { grid: finish(best.cells, true), tries: limit };
}

/**
 * A letter pool with enough to find, one long word worth hunting and nothing rude in it.
 * `band` is the wanted number of expected words; `plantLongWord` hides a 7 or 8 letter answer on purpose.
 */
export function generateGrid(dict: Dictionary, rng: Rng, opts: GridOptions): LetterGrid {
  return searchForGrid(dict, rng, opts).grid;
}
