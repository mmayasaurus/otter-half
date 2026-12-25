// What happens to a bite when something is done to it. Pure: state + action -> state. Shared by scored, replayed
// and practice bites; the caller decides whether the result is stored.
import { isLadderStep } from '@/kits/word-puzzle-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { codeGuesses, STONE_CAP, TANGLE_CAP_MS } from './rules';
import type { CodeProgress, Nudge, OpenTable, StonesProgress, TangleProgress } from './types';

// ---- Code ------------------------------------------------------------------------------------------------------

export type CodeEvent = 'accepted' | 'solved' | 'out' | 'short' | 'repeat' | 'over';

/** `word` has already passed the dictionary. Everything but the last two events uses up no row when refused. */
export function codeStep(
  state: CodeProgress | undefined, word: Word, at: number, table: OpenTable['code'],
): { state: CodeProgress | undefined; event: CodeEvent } {
  if (state?.endedAt !== undefined) return { state, event: 'over' };
  if (word.length !== table.len) return { state, event: 'short' };
  const before = state ?? { guesses: [], startedAt: at };
  if (before.guesses.includes(word)) return { state, event: 'repeat' };
  const guesses = [...before.guesses, word];
  const next: CodeProgress = { ...before, guesses };
  if (word === table.answer) return { state: { ...next, endedAt: at, solved: true }, event: 'solved' };
  if (guesses.length >= codeGuesses(table.len)) return { state: { ...next, endedAt: at, solved: false }, event: 'out' };
  return { state: next, event: 'accepted' };
}

/** "Show me": ends the bite where it stands. */
export function codeGiveUp(state: CodeProgress | undefined, at: number): CodeProgress {
  if (state?.endedAt !== undefined) return state;
  return { guesses: [], startedAt: at, ...state, endedAt: at, solved: false };
}

// ---- Tangle ----------------------------------------------------------------------------------------------------

type TangleTable = OpenTable['tangle'];

/** `slots[i]` is the index of the scrambled letter lying there. The arrangement is never stored. */
export interface TangleState {
  run: TangleProgress | undefined;
  slots: (number | null)[];
  /** The order the rack shows its letters in. */
  order: number[];
}
export type TangleAction =
  | { type: 'start'; calm: boolean; at: number }
  | { type: 'place'; tile: number }
  | { type: 'lift'; slot: number }
  | { type: 'clear' }
  | { type: 'shuffle'; order: number[] }
  | { type: 'nudge'; nudge: Nudge }
  | { type: 'check'; at: number; isWord: (word: Word) => boolean }
  | { type: 'give-up'; at: number };

export const nudgeSlot = (nudge: Nudge, table: TangleTable): number => (nudge === 'first' ? 0 : table.lockIndex);
export const lockedSlots = (run: TangleProgress | undefined, table: TangleTable): number[] =>
  (run?.nudges ?? []).map((n) => nudgeSlot(n, table));

export const arrangement = (state: TangleState, table: TangleTable): string =>
  state.slots.map((tile) => (tile === null ? '' : table.letters[tile])).join('');
export const isFull = (state: TangleState): boolean => state.slots.every((tile) => tile !== null);

/** Puts the right letter into a slot, taking it from the rack first and from a loose slot otherwise. */
function carry(slots: (number | null)[], slot: number, held: readonly number[], table: TangleTable): (number | null)[] {
  const letter = table.answer[slot]!;
  const here = slots[slot];
  if (here !== null && here !== undefined && table.letters[here] === letter) return slots;
  const next = [...slots];
  const tiles = [...table.letters].map((_, i) => i).filter((i) => table.letters[i] === letter);
  const free = tiles.find((i) => !slots.includes(i));
  const loose = tiles.find((i) => {
    const at = slots.indexOf(i);
    return at >= 0 && !held.includes(at);
  });
  const tile = free ?? loose;
  if (tile === undefined) return slots;
  const from = next.indexOf(tile);
  if (from >= 0) next[from] = null;
  next[slot] = tile;
  return next;
}

/** A fresh board for a stored run: scrambled rack, with any nudged letters already in place. */
export function openTangle(run: TangleProgress | undefined, table: TangleTable): TangleState {
  const n = table.letters.length;
  let slots: (number | null)[] = Array.from({ length: n }, () => null);
  if (run?.solved) {
    // The finished word, tile by tile.
    const word = run.found ?? table.answer;
    const used = new Set<number>();
    slots = [...word].map((ch) => {
      const tile = [...table.letters].findIndex((l, i) => l === ch && !used.has(i));
      used.add(tile);
      return tile < 0 ? null : tile;
    });
  } else {
    const held: number[] = [];
    for (const slot of lockedSlots(run, table)) {
      slots = carry(slots, slot, held, table);
      held.push(slot);
    }
  }
  return { run, slots, order: Array.from({ length: n }, (_, i) => i) };
}

export function tangleStep(state: TangleState, action: TangleAction, table: TangleTable): TangleState {
  const { run, slots } = state;
  if (action.type === 'start') {
    if (run) return state;
    return { ...state, run: { startedAt: action.at, calm: action.calm, nudges: [], tries: 0 } };
  }
  if (!run || run.endedAt !== undefined) return state;
  const held = lockedSlots(run, table);
  switch (action.type) {
    case 'place': {
      const at = slots.indexOf(null);
      if (at < 0 || slots.includes(action.tile) || !table.letters[action.tile]) return state;
      return { ...state, slots: slots.map((tile, i) => (i === at ? action.tile : tile)) };
    }
    case 'lift':
      if (held.includes(action.slot) || slots[action.slot] == null) return state;
      return { ...state, slots: slots.map((tile, i) => (i === action.slot ? null : tile)) };
    case 'clear':
      return { ...state, slots: slots.map((tile, i) => (held.includes(i) ? tile : null)) };
    case 'shuffle':
      return { ...state, order: action.order };
    case 'nudge': {
      if (run.nudges.includes(action.nudge)) return state;
      return {
        ...state,
        run: { ...run, nudges: [...run.nudges, action.nudge] },
        slots: carry(slots, nudgeSlot(action.nudge, table), held, table),
      };
    }
    case 'check': {
      if (!isFull(state)) return state;
      const word = arrangement(state, table);
      const right = word === table.answer;
      if (!right && !action.isWord(word)) return { ...state, run: { ...run, tries: run.tries + 1 } };
      const ms = Math.min(Math.max(0, action.at - run.startedAt), TANGLE_CAP_MS);
      return { ...state, run: { ...run, endedAt: action.at, ms, solved: true, ...(right ? {} : { found: word }) } };
    }
    case 'give-up': {
      const ms = Math.min(Math.max(0, action.at - run.startedAt), TANGLE_CAP_MS);
      return { ...state, run: { ...run, endedAt: action.at, ms, solved: false } };
    }
  }
}

// ---- Stones ----------------------------------------------------------------------------------------------------

type StonesTable = Pick<OpenTable['stones'], 'start' | 'target'>;
export type StonesAction =
  | { type: 'lay'; word: Word; at: number; otter?: boolean }
  | { type: 'lift' }
  | { type: 'give-up'; at: number };
export type StonesEvent =
  | 'laid' | 'solved' | 'capped' | 'lifted' | 'ended' // it happened
  | 'not-a-step' | 'repeat' | 'nothing' | 'over'; // it did not

export const standingOn = (state: StonesProgress | undefined, table: StonesTable): Word =>
  state?.path.at(-1) ?? table.start;

/** `word` has already passed the dictionary; the one-letter and no-repeat rules are checked here. */
export function stonesStep(
  state: StonesProgress | undefined, action: StonesAction, table: StonesTable,
): { state: StonesProgress | undefined; event: StonesEvent } {
  if (state?.endedAt !== undefined) return { state, event: 'over' };
  if (action.type === 'lift') {
    if (!state || state.path.length === 0) return { state, event: 'nothing' };
    return { state: { ...state, path: state.path.slice(0, -1), lifts: state.lifts + 1 }, event: 'lifted' };
  }
  const before: StonesProgress = state ?? { startedAt: action.at, path: [], laid: [], lifts: 0, otter: false };
  if (action.type === 'give-up') return { state: { ...before, endedAt: action.at, solved: false }, event: 'ended' };
  const { word, at } = action;
  if (!isLadderStep(standingOn(state, table), word)) return { state, event: 'not-a-step' };
  if (word === table.start || before.path.includes(word)) return { state, event: 'repeat' };
  const next: StonesProgress = {
    ...before,
    path: [...before.path, word],
    laid: [...before.laid, word],
    ...(action.otter ? { otter: true, otterWord: word } : {}),
  };
  if (word === table.target) return { state: { ...next, endedAt: at, solved: true }, event: 'solved' };
  if (next.laid.length >= STONE_CAP) return { state: { ...next, endedAt: at, solved: false }, event: 'capped' };
  return { state: next, event: 'laid' };
}

/** The otter's pick: one step nearer the target, an everyday word if there is one. Null when it is stumped. */
export function otterStone(
  dict: Dictionary, distances: ReadonlyMap<Word, number>, state: StonesProgress | undefined, table: StonesTable,
): Word | null {
  const here = standingOn(state, table);
  const taken = new Set([table.start, ...(state?.path ?? [])]);
  const around = dict.neighbours(here, 'all').filter((w) => distances.has(w));
  // A vouched word has no distance of its own: it is one step further than its nearest neighbour.
  const left = distances.get(here) ?? Math.min(...around.map((w) => distances.get(w)!)) + 1;
  const nearer = around.filter((w) => distances.get(w) === left - 1 && !taken.has(w)).sort();
  return nearer.find((w) => dict.isCommon(w)) ?? nearer[0] ?? null;
}
