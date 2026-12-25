// Solo rules: a run, a placement (clears, scoring, chain, status), turning and the end of a run.
// Pure and seeded: the same seed and the same placements give the same run on every phone.
import { bundle, sameBundleTurned, turnCode, type RecipeId } from './bundles';
import {
  CELL_COUNT, EMPTY_BOARD, DECK, canPlace, cellsAt, fitsAnywhere, fullLines, packBoard, unpackBoard, type Board,
} from './deck';
import { deal, firstPile } from './pile';
import type { CoreState } from './types';

export { RULES_VERSION } from './bundles';

export type RuleReason =
  | 'not-playing' | 'no-bundle' | 'no-fit' | 'not-yours' | 'not-your-turn' | 'bad-turn' | 'no-undo' | 'rules-version';

export class RuleError extends Error {
  reason: RuleReason;
  constructor(reason: RuleReason) {
    super(`raftwright: ${reason}`);
    this.name = 'RuleError';
    this.reason = reason;
  }
}

export interface PlaceInfo {
  code: number;
  col: number;
  row: number;
  /** Cell indices the bundle covered. */
  cells: number[];
  /** Cleared rows (planks) and columns (masts). */
  rows: number[];
  cols: number[];
  points: number;
  lash: boolean;
  clearSailing: boolean;
  fullOrder: boolean;
  /** The chain after this placement. */
  chain: number;
  /** A fresh tray arrived after this placement, and whether the fit promise swapped one in. */
  dealt: boolean;
  swapped: boolean;
}

export const POINTS = {
  row: 70,
  col: 120,
  lash: 150,
  chainStep: 20,
  chainCap: 5,
  clearSailing: 200,
  fullOrder: 100,
} as const;

/** Section 4.6. `chain` is the chain AFTER this placement. */
export function scorePlacement(p: {
  n: number; rows: number; cols: number; chain: number; clearSailing: boolean; fullOrder: boolean;
}): number {
  const lines = p.rows + p.cols;
  let points = p.n;
  if (lines >= 1) {
    points += ((POINTS.row * p.rows + POINTS.col * p.cols) * (lines + 1)) / 2;
    points += POINTS.chainStep * Math.min(Math.max(p.chain - 1, 0), POINTS.chainCap);
  }
  if (p.rows >= 1 && p.cols >= 1) points += POINTS.lash;
  if (p.clearSailing) points += POINTS.clearSailing;
  if (p.fullOrder) points += POINTS.fullOrder;
  return points;
}

export function cloneCore(core: CoreState): CoreState {
  return { ...core, pile: core.pile.slice(), tray: core.tray.map((slot) => (slot ? { ...slot } : null)) };
}

/** A core with an empty deck and nothing dealt yet (callers deal next). */
export function blankCore(opts: { seed: number; recipe: RecipeId; rotation: boolean; limit: number | null }): CoreState {
  return {
    seed: opts.seed >>> 0,
    recipe: opts.recipe,
    rotation: opts.rotation,
    limit: opts.limit,
    board: EMPTY_BOARD,
    pile: firstPile(opts.seed >>> 0, opts.recipe, opts.limit),
    pileNo: 0,
    dealt: 0,
    tray: [null, null, null, null],
    score: 0,
    chain: 0,
    bestChain: 0,
    placed: 0,
    planks: 0,
    masts: 0,
    lashes: 0,
    swaps: 0,
    status: 'playing',
  };
}

/** A solo run, first tray dealt. */
export function newRun(opts: { seed: number; recipe: RecipeId; rotation: boolean; limit: number | null }): CoreState {
  const core = blankCore(opts);
  deal(core, unpackBoard(core.board));
  return core;
}

/** Which tray slots hold a bundle that fits somewhere (with this run's turning rule). */
export function trayFits(core: CoreState, board: Board = unpackBoard(core.board)): boolean[] {
  return core.tray.map((slot) => slot !== null && fitsAnywhere(board, slot.code, core.rotation));
}

/**
 * The part of a placement shared by solo and Shared Deck play: lay the bundle, clear, score, count.
 * Returns a draft whose tray slot is empty; the caller deals and decides the status or the turn.
 * `asCode` places the slot's bundle turned (only when turning is allowed).
 */
export function layBundle(core: CoreState, slot: number, col: number, row: number, asCode?: number):
  { draft: CoreState; board: Board; info: PlaceInfo } {
  if (core.status !== 'playing') throw new RuleError('not-playing');
  const held = core.tray[slot];
  if (!held) throw new RuleError('no-bundle');
  let code = held.code;
  if (asCode !== undefined && asCode !== code) {
    if (!core.rotation || !sameBundleTurned(code, asCode)) throw new RuleError('bad-turn');
    code = asCode;
  }
  const board = unpackBoard(core.board);
  if (!canPlace(board, code, col, row)) throw new RuleError('no-fit');

  const b = bundle(code);
  const cells = cellsAt(code, col, row);
  for (const i of cells) board[i] = b.toneIndex;

  const { rows, cols } = fullLines(board);
  for (const r of rows) for (let c = 0; c < DECK.cols; c++) board[r * DECK.cols + c] = 0;
  for (const c of cols) for (let r = 0; r < DECK.rows; r++) board[r * DECK.cols + c] = 0;

  const draft = cloneCore(core);
  draft.tray[slot] = null;
  draft.placed += 1;
  const lines = rows.length + cols.length;
  draft.chain = lines >= 1 ? core.chain + 1 : 0;
  draft.bestChain = Math.max(core.bestChain, draft.chain);
  draft.planks += rows.length;
  draft.masts += cols.length;
  const lash = rows.length >= 1 && cols.length >= 1;
  if (lash) draft.lashes += 1;
  let empty = lines >= 1;
  for (let i = 0; empty && i < CELL_COUNT; i++) if (board[i] !== 0) empty = false;
  const fullOrder = draft.limit !== null && draft.placed === draft.limit;
  const points = scorePlacement({
    n: b.n, rows: rows.length, cols: cols.length, chain: draft.chain, clearSailing: empty, fullOrder,
  });
  draft.score += points;
  draft.board = packBoard(board);
  return {
    draft,
    board,
    info: { code, col, row, cells, rows, cols, points, lash, clearSailing: empty, fullOrder, chain: draft.chain,
      dealt: false, swapped: false },
  };
}

/** Solo placement. Throws RuleError when it is not legal. */
export function place(core: CoreState, slot: number, col: number, row: number, asCode?: number):
  { core: CoreState; info: PlaceInfo } {
  const { draft, board, info } = layBundle(core, slot, col, row, asCode);
  if (draft.tray.every((s) => s === null)) {
    if (draft.limit !== null && draft.dealt >= draft.limit) {
      draft.status = 'complete';
      return { core: draft, info };
    }
    info.dealt = deal(draft, board);
    info.swapped = draft.tray[0]?.swapped === true;
  }
  if (!trayFits(draft, board).some(Boolean)) draft.status = 'stuck';
  return { core: draft, info };
}

/** Calm only: the bundle in `slot` turns a quarter turn clockwise. */
export function turnSlot(core: CoreState, slot: number): CoreState {
  const held = core.tray[slot];
  if (!core.rotation || !held || core.status !== 'playing') return core;
  const next = cloneCore(core);
  next.tray[slot] = { ...held, code: turnCode(held.code) };
  return next;
}

/** "See how you did": the banner state becomes final. */
export function finishRun(core: CoreState): CoreState {
  if (core.status !== 'stuck' && core.status !== 'complete') return core;
  return { ...cloneCore(core), status: 'over' };
}

/** Cleared lines of the latest placement, for undo bookkeeping: sections launched since `before`. */
export function lashDelta(before: CoreState, after: CoreState): number {
  return after.lashes - before.lashes;
}

/** A structural sanity check for documents read back from storage. */
export function isCoreState(value: unknown): value is CoreState {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<CoreState>;
  return typeof c.seed === 'number' && typeof c.board === 'string' && Array.isArray(c.pile)
    && Array.isArray(c.tray) && c.tray.length === 4 && typeof c.score === 'number'
    && typeof c.status === 'string' && typeof c.dealt === 'number';
}
