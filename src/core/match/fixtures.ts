// Tiny games used by the kit's own tests (and handy as minimal examples): an alternating game, a simultaneous
// one and a co-op one. Not exported from the kit's index.
import { defineGame, IllegalMove, type Seat } from './game';

// ---- Pebbles: take 1–3 pebbles in turn; whoever takes the last one wins -------------------------------------

export interface PebblesState {
  left: number;
  next: Seat;
  winner: Seat | null;
}
export interface PebblesMove {
  take: number;
}
export interface PebblesConfig {
  pebbles: number;
}

export const pebbles = defineGame<PebblesState, PebblesMove, PebblesConfig>({
  id: 'meta-fixture-pebbles',
  name: 'Pebbles',
  defaultConfig: { pebbles: 10 },
  setup: ({ config }) => ({ left: config.pebbles, next: 0, winner: null }),
  turn: (s) => (s.winner !== null ? null : s.next),
  moves: (s, seat) => (s.winner !== null || s.next !== seat ? [] : [1, 2, 3].filter((n) => n <= s.left).map((take) => ({ take }))),
  move: (s, move, seat) => {
    if (s.winner !== null) throw new IllegalMove('The game is over');
    if (s.next !== seat) throw new IllegalMove('Not your turn');
    if (!Number.isInteger(move.take) || move.take < 1 || move.take > 3 || move.take > s.left) {
      throw new IllegalMove('Take one, two or three pebbles');
    }
    const left = s.left - move.take;
    return { left, next: seat === 0 ? 1 : 0, winner: left === 0 ? seat : null };
  },
  result: (s) => (s.winner === null ? null : { winner: s.winner, reason: 'last-pebble' }),
  ai: (s, _seat, level, rng) => {
    const options = [1, 2, 3].filter((n) => n <= s.left);
    const best = options.find((n) => (s.left - n) % 4 === 0);
    if (level !== 'easy' && best) return { take: best };
    return { take: rng.pick(options) };
  },
  summary: (s) => `${s.left} left`,
});

// ---- Tide Toss: both pick shell, kelp or wave at once; first to two points ------------------------------------

export type Toss = 'shell' | 'kelp' | 'wave';
const BEATS: Record<Toss, Toss> = { shell: 'kelp', kelp: 'wave', wave: 'shell' };

export interface TossState {
  scores: [number, number];
  /** Seat 0's pick while the step is being applied. */
  held: Toss | null;
  rounds: { picks: [Toss, Toss]; winner: Seat | null }[];
  target: number;
}
export interface TossMove {
  pick: Toss;
}

export const tideToss = defineGame<TossState, TossMove>({
  id: 'meta-fixture-toss',
  name: 'Tide Toss',
  setup: () => ({ scores: [0, 0], held: null, rounds: [], target: 2 }),
  turn: (s) => (s.scores[0] >= s.target || s.scores[1] >= s.target ? null : s.held ? 1 : 'both'),
  moves: (s, seat) => {
    const over = s.scores[0] >= s.target || s.scores[1] >= s.target;
    if (over || (s.held !== null && seat === 0)) return [];
    return (['shell', 'kelp', 'wave'] as Toss[]).map((pick) => ({ pick }));
  },
  move: (s, move, seat) => {
    if (s.scores[0] >= s.target || s.scores[1] >= s.target) throw new IllegalMove('The game is over');
    if (!(move.pick in BEATS)) throw new IllegalMove('Pick shell, kelp or wave');
    if (seat === 0) {
      if (s.held) throw new IllegalMove('You have already picked');
      return { ...s, held: move.pick };
    }
    // Seat 1's half: on its own (validation) it only checks the pick; after seat 0's half it scores the round.
    if (!s.held) return s;
    const winner: Seat | null = s.held === move.pick ? null : BEATS[s.held] === move.pick ? 0 : 1;
    const scores: [number, number] = [s.scores[0] + (winner === 0 ? 1 : 0), s.scores[1] + (winner === 1 ? 1 : 0)];
    return { ...s, scores, held: null, rounds: [...s.rounds, { picks: [s.held, move.pick], winner }] };
  },
  result: (s) =>
    s.scores[0] >= s.target ? { winner: 0, scores: s.scores } : s.scores[1] >= s.target ? { winner: 1, scores: s.scores } : null,
  ai: (_s, _seat, _level, rng) => ({ pick: rng.pick(['shell', 'kelp', 'wave'] as Toss[]) }),
  summary: (s) => `${s.scores[0]} – ${s.scores[1]}`,
});

// ---- Lantern Relay (co-op): light five lanterns in turn within eight moves -----------------------------------

export interface RelayState {
  lit: number;
  movesLeft: number;
  next: Seat;
}
export interface RelayMove {
  spark: boolean;
}

export const lanternRelay = defineGame<RelayState, RelayMove>({
  id: 'meta-fixture-relay',
  name: 'Lantern Relay',
  coop: true,
  setup: () => ({ lit: 0, movesLeft: 8, next: 0 }),
  turn: (s) => (s.lit >= 5 || s.movesLeft === 0 ? null : s.next),
  moves: (s, seat) => (s.lit >= 5 || s.movesLeft === 0 || s.next !== seat ? [] : [{ spark: true }, { spark: false }]),
  move: (s, move, seat) => {
    if (s.lit >= 5 || s.movesLeft === 0) throw new IllegalMove('The relay is over');
    if (s.next !== seat) throw new IllegalMove('Not your turn');
    return { lit: s.lit + (move.spark ? 1 : 0), movesLeft: s.movesLeft - 1, next: seat === 0 ? 1 : 0 };
  },
  result: (s) => (s.lit >= 5 ? { winner: 'both', scores: [s.lit, s.lit] } : s.movesLeft === 0 ? { winner: 'nobody', scores: [s.lit, s.lit] } : null),
});
