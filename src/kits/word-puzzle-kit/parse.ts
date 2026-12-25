// Validators for stored payloads. A phone plays anything that passes, whatever build made it; `null` means
// "this puzzle came from a newer build". They never throw and never look at the dictionary.
import { isLadderStep } from './ladderGraph';
import type { CipherPuzzle, LadderPuzzle, LetterGrid, RackPuzzle, RingPuzzle, SearchGrid } from './types';
import { lineCells } from './wordSearch';

type Loose = Record<string, unknown>;

const isLetter = (v: unknown): v is string => typeof v === 'string' && /^[a-z]$/.test(v);
const isWord = (v: unknown): v is string => typeof v === 'string' && /^[a-z]+$/.test(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isList = (v: unknown, length: number, each: (item: unknown) => boolean): v is unknown[] =>
  Array.isArray(v) && v.length === length && Array.from(v).every(each);

/** A plain object stamped with a generator version. */
function payload(value: unknown): Loose | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const loose = value as Loose;
  return isCount(loose.gen) && loose.gen > 0 ? loose : null;
}
const statsOk = (v: unknown): boolean => {
  if (v === undefined) return true;
  if (typeof v !== 'object' || v === null) return false;
  const stats = v as Loose;
  return isCount(stats.common) && isCount(stats.all);
};

export function parseGrid(value: unknown): LetterGrid | null {
  const p = payload(value);
  if (!p || (p.size !== 4 && p.size !== 5)) return null;
  if (!isList(p.cells, p.size * p.size, (c) => isLetter(c) || c === 'qu') || !statsOk(p.stats)) return null;
  return value as LetterGrid;
}

export function parseRing(value: unknown): RingPuzzle | null {
  const p = payload(value);
  if (!p || !isLetter(p.heart) || !isList(p.petals, 6, isLetter)) return null;
  return new Set([p.heart, ...p.petals]).size === 7 ? (value as RingPuzzle) : null;
}

export function parseRack(value: unknown): RackPuzzle | null {
  const p = payload(value);
  if (!p || !(isList(p.letters, 6, isLetter) || isList(p.letters, 7, isLetter)) || !statsOk(p.stats)) return null;
  return value as RackPuzzle;
}

/** `commonPath` may be empty: features seal it separately. When present it must really cross. */
export function parseLadder(value: unknown): LadderPuzzle | null {
  const p = payload(value);
  if (!p || !isWord(p.start) || !isWord(p.target) || !isCount(p.par) || p.par < 1) return null;
  if (p.start.length !== p.target.length || p.start === p.target) return null;
  if (!Array.isArray(p.commonPath)) return null;
  const path = Array.from(p.commonPath as unknown[]);
  if (!path.every(isWord)) return null;
  if (path.length > 0) {
    if (path[0] !== p.start || path[path.length - 1] !== p.target) return null;
    for (let i = 1; i < path.length; i++) if (!isLadderStep(path[i - 1], path[i])) return null;
  }
  return value as LadderPuzzle;
}

export function parseCipher(value: unknown): CipherPuzzle | null {
  const p = payload(value);
  if (!p || typeof p.cipherText !== 'string' || !isCount(p.digest) || p.digest > 0xffffffff) return null;
  if (typeof p.starters !== 'object' || p.starters === null || Array.isArray(p.starters)) return null;
  const starters = Object.entries(p.starters as Loose);
  return starters.every(([cipher, plain]) => isLetter(cipher) && isLetter(plain)) ? (value as CipherPuzzle) : null;
}

export function parseSearchGrid(value: unknown): SearchGrid | null {
  const p = payload(value);
  if (!p || (p.size !== 8 && p.size !== 9 && p.size !== 10)) return null;
  const { size } = p;
  if (!isList(p.cells, size * size, isLetter)) return null;
  const cells = p.cells;
  if (!Array.isArray(p.placements) || p.placements.length === 0 || !Array.isArray(p.messageCells)) return null;
  const placementsOk = Array.from(p.placements as unknown[]).every((item) => {
    if (typeof item !== 'object' || item === null) return false;
    const { word, start, dir } = item as Loose;
    if (!isWord(word) || !isCount(start) || !isCount(dir)) return false;
    const line = lineCells(size, start, dir, word.length);
    return line !== null && line.every((c, i) => cells[c] === word[i]);
  });
  const message = Array.from(p.messageCells as unknown[]);
  const messageOk = message.every((c, i) =>
    isCount(c) && c < size * size && (i === 0 || c > (message[i - 1] as number)));
  return placementsOk && messageOk ? (value as SearchGrid) : null;
}
