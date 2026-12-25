// Document shapes, collection names and ids (spec section 5).
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { RibbonId } from '../content/copy';
import { puzzleById, puzzleLabel, type PackPuzzle } from '../content/pack';
import { cluesOf, maskOfArt, type Clues } from '../logic/clues';
import { GAME_ID } from '../logic/constants';
import { unpackFinished, type CellMap, type Seat } from '../logic/shared';
import { maskFromClues, type Given, type Grade } from '../logic/solver';
import { packCells, tryUnpackCells } from '@/kits/arcade-board-kit';

export const C = {
  solves: `${GAME_ID}.solves`,
  work: `${GAME_ID}.work`,
  boards: `${GAME_ID}.boards`,
  gifts: `${GAME_ID}.gifts`,
  drafts: `${GAME_ID}.drafts`,
  ledger: `${GAME_ID}.ledger`,
} as const;
export const LIVE_CHANNEL = `${GAME_ID}.live`;
export const LEDGER_ID = 'book';
export const SETTING = {
  autoPebble: `${GAME_ID}.autoPebble`,
  lineReader: `${GAME_ID}.lineReader`,
  cursorPad: `${GAME_ID}.cursorPad`,
  mirrorBar: `${GAME_ID}.mirrorBar`,
  showPaws: `${GAME_ID}.showPaws`,
  lastRows: `${GAME_ID}.lastRows`,
  slipHintSeen: `${GAME_ID}.slipHintSeen`,
  collectedAt: `${GAME_ID}.collectedAt`,
} as const;

export interface SolveDoc { puzzle: string; by: string; at: number; board?: string }

export type WorkKey = `p-${string}` | `g-${string}` | 't-free' | `t-d-${string}` | `t-c-${string}`;
export interface WorkDoc {
  key: WorkKey; size: number; cells: string; startedAt: number;
  /** Tide Pattern only. */
  seed?: number; rv?: number; activeMs?: number; comfort?: ComfortLevel; runId?: string;
}

export type BoardSource = { k: 'pack'; id: string } | { k: 'pattern'; seed: number; mask: string };
export type BoardMode = 'shared' | 'split';
export interface BoardDoc {
  v: 1; mode: BoardMode; source: BoardSource; size: number; rowsSeat?: Seat;
  startedBy: string; startedAt: number; status: 'open' | 'done'; cells?: CellMap;
  doneAt?: number; final?: string; by?: string;
}

export interface GiftDoc {
  v: 1; from: string; to: string; size: 10; clues: Clues; givens: Given[]; grade: Grade; ribbon: RibbonId;
  wrapped: string; status: 'wrapped' | 'solved'; sentAt: number; solvedAt?: number; reply?: string;
}

export interface DraftDoc {
  inks: string; givens: Given[]; title: string; note: string; ribbon: RibbonId; prompt?: string; updatedAt: number;
}

export interface LedgerDoc { v: 1; pages: Record<string, number> }

export const solveId = (puzzleId: string, by: string): string => `${puzzleId}.${by}`;
export const workId = (memberId: string, key: WorkKey): string => `${memberId}.${key}`;
export const sourceKey = (s: BoardSource): string => (s.k === 'pack' ? `p-${s.id}` : `t-${s.seed.toString(36)}`);
export const boardId = (mode: BoardMode, s: BoardSource): string => `${mode === 'split' ? 'h' : 's'}.${sourceKey(s)}`;
export const boardNoteKey = (id: string): string => `${GAME_ID}:board:${id}`;
export const boardDoneKey = (id: string): string => `${GAME_ID}:board-done:${id}`;
export const giftNoteKey = (id: string): string => `${GAME_ID}:gift:${id}`;
export const giftSolvedKey = (id: string): string => `${GAME_ID}:gift-solved:${id}`;

export interface Puzzle { size: number; mask: Uint8Array; clues: Clues; givens: Given[] }

const packCache = new Map<string, Puzzle>();
export function packPuzzle(p: PackPuzzle): Puzzle {
  let found = packCache.get(p.id);
  if (!found) {
    const mask = maskOfArt(p.art);
    found = { size: p.size, mask, clues: cluesOf(mask, p.size), givens: [] };
    packCache.set(p.id, found);
  }
  return found;
}

/** The puzzle on a shared board, or null when its picture is not in this version of the book. */
export function boardPuzzle(b: Pick<BoardDoc, 'source' | 'size'>): Puzzle | null {
  if (b.source.k === 'pack') {
    const p = puzzleById(b.source.id);
    return p ? packPuzzle(p) : null;
  }
  const mask = tryUnpackCells(b.source.mask, 1, b.size * b.size);
  return mask ? { size: b.size, mask, clues: cluesOf(mask, b.size), givens: [] } : null;
}

const giftCache = new Map<string, Puzzle | null>();
/** A gift's puzzle, its picture worked out from the clues. */
export function giftPuzzle(id: string, g: GiftDoc): Puzzle | null {
  const key = `${id}:${g.sentAt}`;
  let found = giftCache.get(key);
  if (found === undefined) {
    const mask = maskFromClues(g.size, g.clues, g.givens);
    found = mask ? { size: g.size, mask, clues: g.clues, givens: g.givens } : null;
    giftCache.set(key, found);
  }
  return found;
}

/** Final is enough: a late "open" header from a phone that was away cannot reopen a finished picture. */
export const boardDone = (b: BoardDoc): boolean => b.status === 'done' || !!b.final;

/** What a board is called while it is still covered. */
export function boardLabel(b: Pick<BoardDoc, 'source'>): string {
  if (b.source.k === 'pattern') return 'Tide pattern';
  const p = puzzleById(b.source.id);
  return p ? puzzleLabel(p) : 'A lost sketch';
}
/** What it is called once it is uncovered. */
export function boardTitle(b: Pick<BoardDoc, 'source'>): string {
  if (b.source.k === 'pattern') return 'Tide pattern';
  return puzzleById(b.source.id)?.title ?? 'A lost sketch';
}
export const boardSize = (b: Pick<BoardDoc, 'size'>): string => `${b.size}×${b.size}`;

export const packStates = (cells: Uint8Array): string => packCells(cells, 2);
export const unpackStates = (packed: string, size: number): Uint8Array =>
  tryUnpackCells(packed, 2, size * size)?.map((v) => (v > 2 ? 0 : v)) ?? new Uint8Array(size * size);

/** Fresh sand with the givens already set. */
export function freshCells(p: Pick<Puzzle, 'size' | 'givens'>): Uint8Array {
  const cells = new Uint8Array(p.size * p.size);
  for (const g of p.givens) cells[g.i] = g.v;
  return cells;
}

/** The finished grid of a done board: the picture's own grains, whoever traced them, and no pebbles. */
export function finishedGrid(b: BoardDoc, mask: Uint8Array): { states: Uint8Array; owners: Uint8Array } {
  const { mask: final, owners } = unpackFinished(b.final, b.by, b.size);
  return { states: final ?? mask, owners };
}
