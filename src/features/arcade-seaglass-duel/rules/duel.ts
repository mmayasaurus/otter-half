// Pass the Board: the deal, ownership scoring, two-swap turns and the end (spec 4.2 to 4.4). Pure.
import { IllegalMove, type AiLevel, type MatchRng } from '@/core/match/game';
import {
  SgCodecError, applyMove, botMove, createState, deserializeState, isLegalMove, legalMoves, serializeState, sgRng,
} from '@/kits/arcade-seaglass-kit';
import type { LevelDef, Move, MoveTally, SgState } from '@/kits/arcade-seaglass-kit';
import {
  BOT_SKILL, CURRENT_EVERY, DUEL_GLASSES, DUEL_LEVEL_MOVES, HEAD_START, MAX_ROUNDS, OWN_WEIGHT, RULES_VERSION, SWAPS_PER_TURN,
  TARGET, THEIR_WEIGHT,
} from './constants';

export type SeatNo = 0 | 1;
export type Pair = [number, number];
/** Glass indices owned by seat 0 and by seat 1. */
export type Colours = [number[], number[]];

/** The current or most recent turn, small enough to store: the board before it and the swaps made on it. */
export interface Recap {
  seat: SeatNo;
  /** 1-based turn number. */
  turn: number;
  /** Serialised board before the turn's first swap. */
  before: string;
  moves: Move[];
  /** Per swap: pieces gained by seat 0 and by seat 1. */
  gains: Pair[];
}

export interface DuelOver { winner: SeatNo | 'draw'; reason: 'target' | 'rounds' }

export interface DuelState {
  v: 1;
  /** RULES_VERSION when the match was created. */
  rules: number;
  seed: number;
  colours: Colours;
  /** The board after the last swap. */
  packed: string;
  meters: Pair;
  turnSeat: SeatNo;
  swapsLeft: 1 | 2;
  turnsDone: number;
  recap: Recap | null;
  /** Pieces each seat's swaps paid to the other seat. */
  gifted: Pair;
  /** Most pieces a seat gained for itself with one swap of its own. */
  bestSwap: Pair;
  over: DuelOver | null;
}

/** The parts of the sea-glass engine the rules use. Injected, so tests can assert exact numbers. */
export interface DuelEngine {
  createState(level: LevelDef, seed: number): SgState;
  applyMove(state: SgState, move: Move): { state: SgState; tally: MoveTally };
  isLegalMove(state: SgState, move: Move): boolean;
  legalMoves(state: SgState): Move[];
  serializeState(state: SgState): string;
  deserializeState(text: string): SgState;
  botMove(state: SgState, rng: { next(): number }, skill: number, opts?: { glassWeight?: readonly number[] }): Move;
}

export const otherSeat = (seat: SeatNo): SeatNo => (seat === 0 ? 1 : 0);

/** An open board of six colours with all specials and a current on one of rows 2 to 5. */
export function duelLevel(seed: number): LevelDef {
  return {
    id: `d-${seed.toString(36)}`, index: 0, glasses: DUEL_GLASSES, mask: '', moves: DUEL_LEVEL_MOVES, objectives: [],
    specials: 3, stars: [0, 0, 0], band: 'rolling',
    current: { row: 2 + (seed % 4), dir: seed & 4 ? 1 : -1, every: CURRENT_EVERY },
  };
}

/** Pieces a swap paid each seat: every removed piece pays the owner of its colour, whoever made the swap. */
export function gainOf(byGlass: readonly number[], colours: Colours): Pair {
  const sum = (seat: SeatNo): number => colours[seat].reduce((n, glass) => n + (byGlass[glass] ?? 0), 0);
  return [sum(0), sum(1)];
}

/** The round being played, 1 to 12; after the end, the round it ended in. */
export function roundOf(s: Pick<DuelState, 'turnsDone' | 'over'>): number {
  return Math.min(MAX_ROUNDS, Math.floor((s.over ? Math.max(0, s.turnsDone - 1) : s.turnsDone) / 2) + 1);
}

/** Who owns a colour. */
export function ownerOf(colours: Colours, glass: number): SeatNo | null {
  if (colours[0].includes(glass)) return 0;
  return colours[1].includes(glass) ? 1 : null;
}

/** Colour weights for the bot and the hint, by glass index. */
export function weightsFor(colours: Colours, seat: SeatNo): number[] {
  return Array.from({ length: DUEL_GLASSES }, (_, glass) => (colours[seat].includes(glass) ? OWN_WEIGHT : THEIR_WEIGHT));
}

function endOf(meters: Pair, turnsDone: number): DuelOver | null {
  const full = Math.max(meters[0], meters[1]) >= TARGET;
  if (!full && turnsDone < MAX_ROUNDS * 2) return null;
  const winner = meters[0] > meters[1] ? 0 : meters[1] > meters[0] ? 1 : 'draw';
  return { winner, reason: full ? 'target' : 'rounds' };
}

const plus = (a: Pair, b: Pair): Pair => [a[0] + b[0], a[1] + b[1]];
const withSeat = (pair: Pair, seat: SeatNo, value: number): Pair => (seat === 0 ? [value, pair[1]] : [pair[0], value]);
const byIndex = (a: number, b: number): number => a - b;

export interface DuelRules {
  setupDuel(rng: MatchRng): DuelState;
  reduceSwap(state: DuelState, move: Move, seat: SeatNo): DuelState;
  duelMoves(state: DuelState): Move[];
  duelHint(sg: SgState, colours: Colours, seat: SeatNo): Move | null;
  duelBotMove(state: DuelState, seat: SeatNo, level: AiLevel, rng: { next(): number }): Move;
}

export function createDuelRules(engine: DuelEngine): DuelRules {
  const read = (packed: string): SgState => {
    try {
      return engine.deserializeState(packed);
    } catch (err) {
      if (err instanceof SgCodecError) throw new IllegalMove('This board needs a different tide. Refresh and try again.');
      throw err;
    }
  };

  return {
    setupDuel(rng) {
      const seed = rng.int(0, 0xffffffff);
      const order = rng.shuffle([0, 1, 2, 3, 4, 5]);
      return {
        v: 1, rules: RULES_VERSION, seed,
        colours: [order.slice(0, 3).sort(byIndex), order.slice(3).sort(byIndex)],
        packed: engine.serializeState(engine.createState(duelLevel(seed), seed)),
        meters: [0, HEAD_START], turnSeat: 0, swapsLeft: SWAPS_PER_TURN, turnsDone: 0,
        recap: null, gifted: [0, 0], bestSwap: [0, 0], over: null,
      };
    },

    reduceSwap(state, move, seat) {
      if (state.over) throw new IllegalMove('This board is already settled.');
      if (seat !== state.turnSeat) throw new IllegalMove("Hold on, it's not your turn yet.");
      const sg = read(state.packed);
      if (!engine.isLegalMove(sg, move)) throw new IllegalMove("Those two don't line anything up.");
      const { state: after, tally } = engine.applyMove(sg, move);

      const other = otherSeat(seat);
      const gain = gainOf(tally.byGlass, state.colours);
      const meters = plus(state.meters, gain);
      const swap: Move = { a: move.a, b: move.b };
      const starts = state.swapsLeft === SWAPS_PER_TURN || !state.recap;
      const recap: Recap = starts || !state.recap
        ? { seat, turn: state.turnsDone + 1, before: state.packed, moves: [swap], gains: [gain] }
        : { ...state.recap, moves: [...state.recap.moves, swap], gains: [...state.recap.gains, gain] };
      const next: DuelState = {
        ...state, meters, recap, packed: engine.serializeState(after),
        gifted: withSeat(state.gifted, seat, state.gifted[seat] + gain[other]),
        bestSwap: withSeat(state.bestSwap, seat, Math.max(state.bestSwap[seat], gain[seat])),
      };
      if (state.swapsLeft > 1) return { ...next, swapsLeft: 1 };

      const turnsDone = state.turnsDone + 1;
      const over = endOf(meters, turnsDone);
      // The last mover stays in `turnSeat` once it is over; nobody is asked to move any more.
      return over ? { ...next, turnsDone, over } : { ...next, turnsDone, turnSeat: other, swapsLeft: SWAPS_PER_TURN };
    },

    duelMoves: (state) => (state.over ? [] : engine.legalMoves(read(state.packed))),

    duelHint: (sg, colours, seat) =>
      sg.status === 'playing' ? engine.botMove(sg, sgRng(sg.movesMade), 1, { glassWeight: weightsFor(colours, seat) }) : null,

    duelBotMove: (state, seat, level, rng) =>
      engine.botMove(read(state.packed), rng, BOT_SKILL[level], { glassWeight: weightsFor(state.colours, seat) }),
  };
}

export const { setupDuel, reduceSwap, duelMoves, duelHint, duelBotMove } = createDuelRules({
  createState, applyMove, isLegalMove, legalMoves, serializeState, deserializeState, botMove,
});
