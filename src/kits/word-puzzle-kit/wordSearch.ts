import { LETTER_WEIGHTS } from '@/kits/word-kit';
import { foldAccents } from './cipher';
import { byCode, openStream, type Stream } from './stream';
import { SEARCH_ATTEMPTS, SEARCH_MAX_WORDS, SEARCH_PASSES } from './tuning';
import type { Rng, SearchFail, SearchFillResult, SearchGrid } from './types';
import { GEN_VERSION } from './version';

/** [dRow, dCol] by `dir`: E, S, SE, NE, W, N, NW, SW. */
export const SEARCH_DIRS: readonly (readonly [number, number])[] = Object.freeze([
  [0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1],
] as const);
const LEVEL_DIRS = { easy: [0, 1], medium: [0, 1, 2, 3], hard: [0, 1, 2, 3, 4, 5, 6, 7] } as const;

/** Lowercase a-z only, accents folded: "Ice cream!" becomes "icecream". */
export function normalizeSearchWord(raw: string): string {
  return foldAccents(raw).toLowerCase().replace(/[^a-z]/g, '');
}

/** The cells of a straight run, or null when it leaves the grid. */
export function lineCells(size: number, start: number, dir: number, length: number): number[] | null {
  const step = SEARCH_DIRS[dir];
  if (!step || length < 1 || !Number.isInteger(start) || start < 0 || start >= size * size) return null;
  const row = Math.floor(start / size);
  const col = start % size;
  const endRow = row + step[0] * (length - 1);
  const endCol = col + step[1] * (length - 1);
  if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) return null;
  return Array.from({ length }, (_, i) => (row + step[0] * i) * size + col + step[1] * i);
}

/** Where a hidden word lies, from its first letter to its last. */
export function placementCells(grid: SearchGrid, index: number): number[] {
  const placement = grid.placements[index];
  const cells = placement && lineCells(grid.size, placement.start, placement.dir, placement.word.length);
  if (!cells) throw new RangeError(`placementCells: no placement ${index}`);
  return cells;
}

/** Which hidden word a drawn line covers, in either direction; -1 when it is not one of them. */
export function findPlacement(grid: SearchGrid, path: readonly number[]): number {
  return grid.placements.findIndex((placement, index) => {
    if (placement.word.length !== path.length) return false;
    const cells = placementCells(grid, index);
    return cells.every((c, i) => c === path[i]) || cells.every((c, i) => c === path[path.length - 1 - i]);
  });
}

// ── Checks before anything is laid out ──────────────────────────────────────────────────────────────────

const reversed = (word: string): string => [...word].reverse().join('');

interface Entry { word: string; raw: string }

/** The first rule the list breaks, with the words that break it as the caller typed them. */
function refuse(entries: readonly Entry[], size: number, message: string): { reason: SearchFail; words?: string[] } | null {
  const raws = (list: readonly Entry[]) => list.map((e) => e.raw);
  const short = entries.filter((e) => e.word.length < 3);
  if (entries.length === 0 || short.length > 0) return { reason: 'too-short', words: raws(short) };
  const long = entries.filter((e) => e.word.length > size);
  if (long.length > 0) return { reason: 'too-long', words: raws(long) };
  const room = Math.floor(size * size * 0.6);
  let letters = 0;
  const extra = entries.filter((e, i) => {
    letters += e.word.length;
    return i >= SEARCH_MAX_WORDS || letters > room;
  });
  if (extra.length > 0) return { reason: 'too-many', words: raws(extra) };
  const nested = entries.filter((e) => entries.some((other) => other !== e && (
    other.word.includes(e.word) || other.word.includes(reversed(e.word))
    || e.word.includes(other.word) || e.word.includes(reversed(other.word))
  )));
  if (nested.length > 0) return { reason: 'nested', words: raws(nested) };
  if (message.length > size * size - Math.max(...entries.map((e) => e.word.length))) {
    return { reason: 'message-does-not-fit' };
  }
  return null;
}

// ── Layout ──────────────────────────────────────────────────────────────────────────────────────────────

type Placement = SearchGrid['placements'][number];

function placeWords(stream: Stream, words: readonly string[], size: number, dirs: readonly number[], cells: string[]): Placement[] | null {
  const placed: Placement[] = [];
  for (const word of words) {
    const options: { start: number; dir: number; at: number[] }[] = [];
    const cumulative: number[] = [];
    let total = 0;
    for (let start = 0; start < size * size; start++) {
      for (const dir of dirs) {
        const at = lineCells(size, start, dir, word.length);
        if (!at || at.some((c, i) => cells[c] !== '' && cells[c] !== word[i])) continue;
        total += 1 + 3 * at.filter((c) => cells[c] !== '').length;
        options.push({ start, dir, at });
        cumulative.push(total);
      }
    }
    if (options.length === 0) return null;
    const { start, dir, at } = options[stream.weighted(cumulative)];
    at.forEach((c, i) => { cells[c] = word[i]; });
    placed.push({ word, start, dir });
  }
  return placed;
}

// ── Post-scan ───────────────────────────────────────────────────────────────────────────────────────────

/** Every line segment that must not be there: a second copy of a word, or something rude by accident. */
function violations(
  cells: readonly string[], size: number, placed: readonly Placement[], message: ReadonlySet<number>,
  isDenied: (word: string) => boolean,
): number[][] {
  const lines = placed.map((p) => lineCells(size, p.start, p.dir, p.word.length)!);
  const lineOf = new Map(placed.map((p, i) => [p.word, lines[i]]));
  const longest = Math.min(size, Math.max(8, ...placed.map((p) => p.word.length)));
  const bad: number[][] = [];
  for (let start = 0; start < size * size; start++) {
    for (const [dRow, dCol] of SEARCH_DIRS) {
      let row = Math.floor(start / size);
      let col = start % size;
      let text = '';
      const at: number[] = [];
      while (at.length < longest && row >= 0 && row < size && col >= 0 && col < size) {
        const end = row * size + col;
        at.push(end);
        text += cells[end];
        row += dRow;
        col += dCol;
        if (at.length < 3) continue;
        const own = lineOf.get(text);
        if (own) {
          // Read from either end, a word's own line is fine (a palindrome matches both ways).
          const first = own[0];
          const last = own[own.length - 1];
          if (!((start === first && end === last) || (start === last && end === first))) bad.push(at.slice());
        }
        if (at.length < 4 || at.length > 8 || !isDenied(text)) continue;
        // What the author typed is theirs: a word or a message may contain anything.
        const authored = lines.some((line) => at.every((c) => line.includes(c)))
          || (dRow === 0 && dCol === 1 && at.every((c) => message.has(c)));
        if (!authored) bad.push(at.slice());
      }
    }
  }
  return bad;
}

const FILL_LETTERS = [...'abcdefghijklmnopqrstuvwxyz'];

/**
 * Hides the words in a letter grid. Words are content, never checked against the dictionary; a hidden message
 * is spelled by the leftover cells in reading order. Every word is there exactly once.
 */
export function fillWordSearch(words: string[], rng: Rng, opts: {
  size: 8 | 9 | 10; directions: 'easy' | 'medium' | 'hard'; hiddenMessage?: string;
  isDenied(word: string): boolean;
}): SearchFillResult {
  const { size } = opts;
  if (size !== 8 && size !== 9 && size !== 10) throw new RangeError(`fillWordSearch: size must be 8 to 10, got ${size}`);
  const dirs = LEVEL_DIRS[opts.directions];
  if (!dirs) throw new RangeError(`fillWordSearch: unknown level ${opts.directions}`);
  const stream = openStream(rng);

  const entries: Entry[] = [];
  for (const raw of words) {
    const word = normalizeSearchWord(raw);
    if (!entries.some((e) => e.word === word)) entries.push({ word, raw });
  }
  const message = normalizeSearchWord(opts.hiddenMessage ?? '');
  const refusal = refuse(entries, size, message);
  if (refusal) return { ok: false, ...refusal };

  const order = entries.map((e) => e.word).sort((a, b) => b.length - a.length || byCode(a, b));
  const pool = order.join('');
  let running = 0;
  const weights = FILL_LETTERS.map((ch) => (running += LETTER_WEIGHTS[ch]));
  const filler = opts.directions === 'hard'
    ? () => pool[stream.below(pool.length)]
    : () => FILL_LETTERS[stream.weighted(weights)];

  let messageSqueezed = false;
  for (let attempt = 0; attempt < SEARCH_ATTEMPTS; attempt++) {
    const cells: string[] = new Array(size * size).fill('');
    const placed = placeWords(stream, order, size, dirs, cells);
    if (!placed) continue;
    const free = cells.flatMap((cell, i) => (cell === '' ? [i] : []));
    if (free.length < message.length) {
      messageSqueezed = true;
      continue;
    }
    const messageCells = [...message].map((_, j) => free[Math.floor((j * free.length) / message.length)]);
    messageCells.forEach((c, j) => { cells[c] = message[j]; });
    const messageSet = new Set(messageCells);
    const fillers = free.filter((c) => !messageSet.has(c));
    const isFiller = new Set(fillers);
    for (const c of fillers) cells[c] = filler();

    let clean = false;
    for (let pass = 0; pass < SEARCH_PASSES; pass++) {
      const bad = violations(cells, size, placed, messageSet, opts.isDenied);
      clean = bad.length === 0;
      if (clean || bad.some((line) => !line.some((c) => isFiller.has(c)))) break;
      const again = new Set(bad.flat().filter((c) => isFiller.has(c)));
      for (const c of [...again].sort((a, b) => a - b)) cells[c] = filler();
    }
    if (!clean) continue;
    return {
      ok: true,
      grid: {
        gen: GEN_VERSION, size, cells, messageCells,
        placements: entries.map((e) => placed.find((p) => p.word === e.word)!),
      },
    };
  }
  return { ok: false, reason: messageSqueezed ? 'message-does-not-fit' : 'no-fit' };
}
