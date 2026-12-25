// Game state: always derived from { seed, mode, moves }. Both phones rebuild the same game from the same log.
import { reshuffleAfterSwap, shuffledBag, takeFromRack } from './bag';
import { RAFT_RULES, tileValue } from './rules';
import type {
  FinalResult, GameSummary, HistoryEntry, Move, MoveFailure, Placement, ScoredMove, Seat, TileMode, TileRules,
  TileState, VisibleRacks,
} from './types';
import { checkStructure } from './validate';

/** Thrown by `replay` when move `index` of a log is not legal: the log is corrupt or from other rules. */
export class TileReplayError extends Error {
  readonly index: number;
  readonly reason: MoveFailure;
  constructor(index: number, reason: MoveFailure) {
    super(`Move ${index} of this game cannot be replayed (${reason})`);
    this.name = 'TileReplayError';
    this.index = index;
    this.reason = reason;
  }
}

export function newGame(seed: number, mode: TileMode, rules: TileRules = RAFT_RULES): TileState {
  const tiles = shuffledBag(seed >>> 0, rules);
  const n = rules.rackSize;
  const bag = tiles.slice(2 * n);
  return {
    rules,
    seed: seed >>> 0,
    mode,
    board: new Array<null>(rules.size * rules.size).fill(null),
    racks: [tiles.slice(0, n), tiles.slice(n, 2 * n)],
    bag,
    bagCount: bag.length,
    scores: [0, 0],
    turn: 0,
    phase: 'play',
    endReason: null,
    scorelessStreak: 0,
    turnsTaken: [0, 0],
    moves: [],
    history: [],
  };
}

const withSeat = <T>(pair: readonly [T, T], seat: Seat, value: T): [T, T] =>
  seat === 0 ? [value, pair[1]] : [pair[0], value];

/** Applies a move that `checkStructure` or `validateMove` accepted for this very state. Never mutates `state`. */
export function applyMove(state: TileState, scored: ScoredMove): TileState {
  const { move, seat } = scored;
  if (state.phase === 'over') throw new Error('applyMove: the game is over');
  if (seat !== state.turn) throw new Error(`applyMove: it is seat ${state.turn}'s turn, not seat ${seat}'s`);

  const index = state.moves.length;
  const rackBefore = state.racks[seat];
  let board = state.board;
  let rack = rackBefore;
  let bag = state.bag;
  let drawn: string[] = [];

  if (move.kind !== 'pass') {
    const spent = move.kind === 'swap' ? move.letters : move.tiles.map((t) => (t.blank ? '?' : t.letter));
    const kept = takeFromRack(rackBefore, spent);
    if (!kept) throw new Error('applyMove: those tiles are not in the rack');
    drawn = bag.slice(0, spent.length);
    rack = [...kept, ...drawn];
    bag = bag.slice(spent.length);
    if (move.kind === 'swap') {
      bag = reshuffleAfterSwap(bag, spent, state.seed, index);
    } else {
      board = board.slice();
      for (const t of move.tiles) board[t.cell] = { letter: t.letter, blank: t.blank === true, seat, move: index };
    }
  }

  const scores = withSeat(state.scores, seat, state.scores[seat] + scored.score);
  const scorelessStreak = scored.score === 0 ? state.scorelessStreak + 1 : 0;

  let phase: TileState['phase'] = state.phase;
  let { endReason, turn } = state;
  if (state.phase === 'final-turns') {
    phase = 'over';
  } else {
    const wentOut = move.kind === 'place' && rack.length === 0;
    if (wentOut || scorelessStreak >= state.rules.stallTurns) {
      endReason = wentOut ? 'rack-out' : 'stalled';
      // Seat 1 always gets the last word, so both seats finish with the same number of turns.
      phase = seat === 1 ? 'over' : 'final-turns';
    }
    if (phase !== 'over') turn = seat === 0 ? 1 : 0;
  }

  const entry: HistoryEntry = { ...scored, rackBefore: rackBefore.slice(), drawn, totalAfter: [scores[0], scores[1]] };
  return {
    ...state,
    board,
    racks: withSeat(state.racks, seat, rack),
    bag,
    bagCount: bag.length,
    scores,
    turn,
    phase,
    endReason,
    scorelessStreak,
    turnsTaken: withSeat(state.turnsTaken, seat, state.turnsTaken[seat] + 1),
    moves: [...state.moves, move],
    history: [...state.history, entry],
  };
}

/** Rebuilds the whole game from its log. Never consults a dictionary. */
export function replay(
  seed: number,
  mode: TileMode,
  moves: readonly Move[],
  rules: TileRules = RAFT_RULES,
): TileState {
  let state = newGame(seed, mode, rules);
  moves.forEach((move, index) => {
    const check = checkStructure(state, move);
    if (!check.ok) throw new TileReplayError(index, check.reason);
    state = applyMove(state, check.scored);
  });
  return state;
}

/** The result as it stands. On an unfinished game: "as if it ended now". */
export function finalScores(state: TileState): FinalResult {
  const left = (seat: Seat) => state.racks[seat].reduce((sum, ch) => sum + tileValue(ch, ch === '?', state.rules), 0);
  const deductions: [number, number] = [left(0), left(1)];
  const scores: [number, number] = [
    Math.max(0, state.scores[0] - deductions[0]),
    Math.max(0, state.scores[1] - deductions[1]),
  ];
  if (state.mode === 'coop') {
    const clearBonus = state.racks[0].length + state.racks[1].length === 0 ? state.rules.coopClearBonus : 0;
    const total = state.scores[0] + state.scores[1] - deductions[0] - deductions[1] + clearBonus;
    return { scores, deductions, shared: Math.max(0, total), clearBonus, winner: null };
  }
  const winner = scores[0] === scores[1] ? 'draw' : scores[0] > scores[1] ? 0 : 1;
  return { scores, deductions, shared: null, clearBonus: 0, winner };
}

/** The single place that decides which racks a screen may show. */
export function visibleRacks(state: TileState, viewer: Seat): VisibleRacks {
  const theirs = state.racks[viewer === 0 ? 1 : 0];
  const open = state.mode === 'coop' || state.phase === 'over';
  return { mine: state.racks[viewer].slice(), theirs: open ? theirs.slice() : null, theirCount: theirs.length };
}

export function summarise(state: TileState): GameSummary {
  const summary: GameSummary = {
    turns: state.history.length,
    tilesPlaced: 0,
    bestPlay: null,
    longestWord: null,
    fullRacks: [0, 0],
  };
  state.history.forEach((entry, index) => {
    const { move, seat, score, words } = entry;
    if (move.kind !== 'place') return;
    summary.tilesPlaced += move.tiles.length;
    if (entry.fullRack) summary.fullRacks[seat] += 1;
    if (!summary.bestPlay || score > summary.bestPlay.score) {
      summary.bestPlay = { seat, word: words[0]!.word, score, index };
    }
    for (const { word } of words) {
      if (!summary.longestWord || word.length > summary.longestWord.word.length) summary.longestWord = { seat, word };
    }
  });
  return summary;
}

/**
 * Cleans an unsent arrangement after the game moved on: drops tiles whose cell is now taken (or used twice) and
 * tiles that are no longer in that seat's rack. Order and object identity are kept, so extra fields survive.
 */
export function reconcileDraft<T extends Placement>(state: TileState, seat: Seat, draft: readonly T[]): T[] {
  const cells = new Set<number>();
  let rack: string[] = state.racks[seat];
  return draft.filter((tile) => {
    if (state.board[tile.cell] !== null || cells.has(tile.cell)) return false;
    const left = takeFromRack(rack, [tile.blank ? '?' : tile.letter]);
    if (!left) return false;
    rack = left;
    cells.add(tile.cell);
    return true;
  });
}
