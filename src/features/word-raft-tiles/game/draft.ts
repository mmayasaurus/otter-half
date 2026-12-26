// Tiles arranged but not played. A pure reducer: it knows cells and rack slots, never words or geometry.
import { BOARD_SIZE, CELL_COUNT, colOf, reconcileDraft, rowOf, visibleRacks } from '@/kits/word-tiles-kit';
import type { HistoryEntry, Move, Rng, Seat, TileState } from '@/kits/word-tiles-kit';

/** `letter` is the letter shown; `rackIndex` names one physical tile. */
export interface DraftTile {
  cell: number;
  rackIndex: number;
  letter: string;
  blank: boolean;
}
export type Dir = 'across' | 'down';
export interface Draft {
  /** `log.length` this arrangement was made for. */
  atMove: number;
  /** In the order they were put down. */
  tiles: DraftTile[];
  /** Display order of my rack: a permutation of its indices. */
  order: number[];
  picked: number | null;
  cursor: { cell: number; dir: Dir } | null;
}

/** What the reducer may ask about the game. */
export interface DraftCtx {
  rack: readonly string[];
  board: TileState['board'];
  /** Tiles may be put down (it is my turn). Reordering and shuffling always work. */
  canPlace: boolean;
}

/** Actions that may put a blank down carry the `letter` it stands for; without one nothing happens. */
export type DraftAction =
  | { type: 'tapRack'; index: number; letter?: string }
  | { type: 'tapCell'; cell: number; letter?: string }
  | { type: 'dropCell'; index: number; cell: number; letter?: string }
  /** `slot` counts the tiles shown in the rack row. */
  | { type: 'dropRack'; index: number; slot: number }
  | { type: 'recall' }
  | { type: 'shuffle'; rnd: Rng }
  | { type: 'load'; move: Move };

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

export function emptyDraft(rackLength: number, atMove: number): Draft {
  return { atMove, tiles: [], order: range(rackLength), picked: null, cursor: null };
}

export const tileAt = (draft: Draft, cell: number): DraftTile | undefined => draft.tiles.find((t) => t.cell === cell);
const isPlaced = (draft: Draft, index: number): boolean => draft.tiles.some((t) => t.rackIndex === index);
const isFree = (draft: Draft, ctx: DraftCtx, cell: number): boolean =>
  cell >= 0 && cell < CELL_COUNT && ctx.board[cell] === null && !tileAt(draft, cell);

/** Rack indices still in the rack, in display order. */
export const shownRack = (draft: Draft): number[] => draft.order.filter((i) => !isPlaced(draft, i));

export function draftMove(draft: Draft): Move {
  return {
    kind: 'place',
    tiles: draft.tiles.map(({ cell, letter, blank }) => (blank ? { cell, letter, blank } : { cell, letter })),
  };
}

/** The next empty cell after `cell`, skipping whatever lies in between; null at the edge. */
export function nextFree(draft: Draft, ctx: DraftCtx, cell: number, dir: Dir): number | null {
  const [step, start] = dir === 'across' ? [1, colOf(cell)] : [BOARD_SIZE, rowOf(cell)];
  for (let i = start + 1, at = cell + step; i < BOARD_SIZE; i++, at += step) if (isFree(draft, ctx, at)) return at;
  return null;
}

/** The blank this action would put on the board, if it needs a letter first. */
export function wantsLetter(draft: Draft, ctx: DraftCtx, action: DraftAction): boolean {
  if (!ctx.canPlace || ('letter' in action && action.letter)) return false;
  let index: number | null = null;
  if (action.type === 'tapRack' && draft.cursor && isFree(draft, ctx, draft.cursor.cell)) index = action.index;
  if (action.type === 'tapCell' && isFree(draft, ctx, action.cell)) index = draft.picked;
  if (action.type === 'dropCell' && isFree(draft, ctx, action.cell)) index = action.index;
  return index !== null && ctx.rack[index] === '?' && !isPlaced(draft, index);
}

function put(draft: Draft, ctx: DraftCtx, index: number, cell: number, letter?: string): Draft {
  if (!ctx.canPlace || !isFree(draft, ctx, cell) || ctx.rack[index] === undefined) return draft;
  const lying = draft.tiles.find((t) => t.rackIndex === index);
  const blank = ctx.rack[index] === '?';
  const shown = blank ? (letter ?? lying?.letter) : ctx.rack[index];
  if (!shown || !/^[a-z]$/.test(shown)) return draft;
  const tile: DraftTile = { cell, rackIndex: index, letter: shown, blank };
  return { ...draft, tiles: [...draft.tiles.filter((t) => t !== lying), tile], picked: null };
}

/** Back to the first free slot, which is the one after the tiles still in the row. */
function takeBack(draft: Draft, index: number): Draft {
  return {
    ...draft,
    tiles: draft.tiles.filter((t) => t.rackIndex !== index),
    order: [...draft.order.filter((i) => i !== index), index],
    picked: null,
  };
}

function shuffled(draft: Draft, ctx: DraftCtx, rnd: Rng): Draft {
  const shown = shownRack(draft);
  if (new Set(shown.map((i) => ctx.rack[i])).size < 2) return draft;
  const letters = (list: number[]) => list.map((i) => ctx.rack[i]).join('');
  const next = shown.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  // The same row again would look like a dead button: turn it until it reads differently.
  while (letters(next) === letters(shown)) next.push(next.shift()!);
  return { ...draft, order: [...next, ...draft.order.filter((i) => isPlaced(draft, i))], picked: null };
}

export function draftReducer(draft: Draft, action: DraftAction, ctx: DraftCtx): Draft {
  switch (action.type) {
    case 'tapRack': {
      const { index, letter } = action;
      if (!ctx.canPlace || ctx.rack[index] === undefined || isPlaced(draft, index)) return draft;
      const { cursor } = draft;
      if (cursor && isFree(draft, ctx, cursor.cell)) {
        const next = put(draft, ctx, index, cursor.cell, letter);
        if (next === draft) return draft;
        const cell = nextFree(next, ctx, cursor.cell, cursor.dir);
        return { ...next, cursor: cell === null ? null : { cell, dir: cursor.dir } };
      }
      return { ...draft, cursor: null, picked: draft.picked === index ? null : index };
    }
    case 'tapCell': {
      const { cell, letter } = action;
      const mine = tileAt(draft, cell);
      if (mine) return takeBack(draft, mine.rackIndex);
      if (!isFree(draft, ctx, cell) || !ctx.canPlace) return draft;
      if (draft.picked !== null) return put(draft, ctx, draft.picked, cell, letter);
      const { cursor } = draft;
      if (cursor?.cell !== cell) return { ...draft, cursor: { cell, dir: 'across' } };
      return { ...draft, cursor: cursor.dir === 'across' ? { cell, dir: 'down' } : null };
    }
    case 'dropCell':
      return put(draft, ctx, action.index, action.cell, action.letter);
    case 'dropRack': {
      const { index } = action;
      if (ctx.rack[index] === undefined) return draft;
      const tiles = draft.tiles.filter((t) => t.rackIndex !== index);
      const shown = shownRack({ ...draft, tiles }).filter((i) => i !== index);
      shown.splice(Math.max(0, Math.min(action.slot, shown.length)), 0, index);
      const lying = draft.order.filter((i) => !shown.includes(i));
      return { ...draft, tiles, order: [...shown, ...lying], picked: null };
    }
    case 'recall':
      return { ...draft, tiles: [], picked: null, cursor: null };
    case 'shuffle':
      return shuffled(draft, ctx, action.rnd);
    case 'load': {
      if (!ctx.canPlace || action.move.kind !== 'place') return draft;
      let next: Draft = { ...draft, tiles: [], picked: null, cursor: null };
      for (const t of action.move.tiles) {
        const index = ctx.rack.findIndex((ch, i) => ch === (t.blank ? '?' : t.letter) && !isPlaced(next, i));
        if (index >= 0) next = put(next, ctx, index, t.cell, t.letter);
      }
      return next;
    }
  }
}

/** My display order after a move of mine: what stayed keeps its place, new tiles come in at the end. */
function carryOrder(order: readonly number[], entry: HistoryEntry): number[] {
  const { move, rackBefore, drawn } = entry;
  const spent = move.kind === 'place' ? move.tiles.map((t) => (t.blank ? '?' : t.letter)) : move.kind === 'swap' ? move.letters : [];
  // The kit removes the first match, letter by letter; follow it so that indices keep naming the same tiles.
  const left = rackBefore.map((ch, i) => ({ ch, i }));
  for (const ch of spent) left.splice(left.findIndex((t) => t.ch === ch), 1);
  const now = new Map(left.map((t, i) => [t.i, i]));
  return [...order.flatMap((i) => now.get(i) ?? []), ...drawn.map((_, i) => left.length + i)];
}

const isPermutation = (order: readonly number[], n: number): boolean =>
  order.length === n && new Set(order).size === n && order.every((i) => Number.isInteger(i) && i >= 0 && i < n);

/**
 * Brings a draft up to date with the game: after a move arrived, after a reload, after a conflict. Tiles that still
 * fit stay where they are; when it is no longer my turn they all come back.
 */
export function syncDraft(draft: Draft, state: TileState, seat: Seat, canPlace: boolean): Draft {
  const { mine: rack } = visibleRacks(state, seat);
  const at = state.history.length;
  let { order } = draft;
  for (let i = Math.max(0, draft.atMove); i < at; i++) {
    const entry = state.history[i]!;
    if (entry.seat === seat && order.length === entry.rackBefore.length) order = carryOrder(order, entry);
  }
  if (draft.atMove > at || !isPermutation(order, rack.length)) order = range(rack.length);

  const used = new Set<number>();
  const tiles = (canPlace ? reconcileDraft(state, seat, draft.tiles) : []).flatMap((t): DraftTile[] => {
    const face = t.blank ? '?' : t.letter;
    const fits = (i: number) => rack[i] === face && !used.has(i);
    const rackIndex = fits(t.rackIndex) ? t.rackIndex : rack.findIndex((_, i) => fits(i));
    if (rackIndex < 0) return [];
    used.add(rackIndex);
    return [{ cell: t.cell, rackIndex, letter: t.letter, blank: t.blank }];
  });
  const kept = { ...draft, tiles };
  const cursor = canPlace && draft.cursor && isFree(kept, { rack, board: state.board, canPlace }, draft.cursor.cell) ? draft.cursor : null;
  return { atMove: at, tiles, order, picked: null, cursor };
}

/** Reads a draft back from the device; anything odd is simply forgotten. */
export function readDraft(value: unknown): Draft | null {
  const d = value as Partial<Draft> | null | undefined;
  if (!d || typeof d !== 'object' || !Number.isInteger(d.atMove) || !Array.isArray(d.order) || !Array.isArray(d.tiles)) return null;
  const tiles = d.tiles.filter(
    (t) => t && Number.isInteger(t.cell) && t.cell >= 0 && t.cell < CELL_COUNT && Number.isInteger(t.rackIndex) && /^[a-z]$/.test(t.letter) && typeof t.blank === 'boolean',
  );
  const c = d.cursor;
  const cursor = c && Number.isInteger(c.cell) && c.cell >= 0 && c.cell < CELL_COUNT && (c.dir === 'across' || c.dir === 'down') ? { cell: c.cell, dir: c.dir } : null;
  return { atMove: d.atMove!, tiles, order: d.order, picked: null, cursor };
}
