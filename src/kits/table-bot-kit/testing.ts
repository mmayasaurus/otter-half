// Helpers for tests: self-play, a hand-driven clock, a determinizer check, and seven tiny games.
import { rng, seedFrom } from '@/core/gamekit/rng';
import type { BotLevel, BotSpec, Outcome, Seat, SeedCursor, TableGame } from './types';
import { scrub } from './blind';
import { decide } from './decide';
import { other, sameJson } from './util';

/**
 * Play whole games between two levels. `levels[0]` opens the even games and, unless `alternateFirst` is false,
 * sits in the other seat for the odd ones. The clock is ignored (unless `timed`), so results are identical on
 * every machine and the depth and node caps decide how long it takes.
 */
export function selfPlay<S, M>(spec: BotSpec<S, M>, o: {
  games: number; levels: [BotLevel, BotLevel]; rules: unknown; seed: string; maxCommits?: number;
  alternateFirst?: boolean; timed?: boolean;
}): { wins: [number, number]; draws: number; unfinished: number; commits: number } {
  const { game } = spec;
  const { maxCommits = 500, alternateFirst = true } = o;
  const now = o.timed ? undefined : () => 0;
  const wins: [number, number] = [0, 0];
  let draws = 0;
  let unfinished = 0;
  let commits = 0;
  for (let g = 0; g < o.games; g++) {
    const seed = `${o.seed}:${g}`;
    const swapped = alternateFirst && g % 2 === 1; // levels[0] sits in seat 1
    let s = game.setup(o.rules, { seed, n: 0 }, { firstSeat: 0 }) as S;
    let out = game.outcome(s);
    for (let n = 0; !out && n < maxCommits; n++) {
      const turn = game.toMove(s);
      const seat: Seat = turn === 0 || turn === 1 ? turn : game.legalMoves(s, 0).length > 0 ? 0 : 1;
      const level = o.levels[swapped ? other(seat) : seat];
      const view = game.viewFor ? (game.viewFor(s, seat) as S) : s;
      const { move } = decide(spec, view, seat, level, `${seed}#${n}`, { now });
      s = game.apply(s, move, seat).state as S;
      commits += 1;
      out = game.outcome(s);
    }
    if (!out) unfinished += 1;
    else if (out.kind === 'win') wins[swapped ? other(out.winner) : out.winner] += 1;
    else draws += 1;
  }
  return { wins, draws, unfinished, commits };
}

/** A clock that moves only when told to, or by `perReadMs` each time it is read. */
export function fakeClock(o: { perReadMs?: number } = {}): { now(): number; advance(ms: number): void } {
  let t = 0;
  return {
    now() {
      t += o.perReadMs ?? 0;
      return t;
    },
    advance(ms) {
      t += ms;
    },
  };
}

/**
 * Throws unless every world `determinize` imagines looks exactly like what the seat really sees, and the view
 * it was given is left untouched. Seed cursors are ignored: an imagined world has its own dice.
 */
export function checkDeterminize<S>(
  game: TableGame<S, any, any, any>,
  determinize: (view: S, seat: Seat, rng: () => number) => S,
  states: S[],
  seat: Seat,
): void {
  const spec = { game } as BotSpec<S, any>;
  const see = (s: S): S => (game.viewFor ? (game.viewFor(s, seat) as S) : s);
  const still = (s: S): S => scrub(spec, s, () => 0);
  states.forEach((state, i) => {
    const view = see(state);
    const before = JSON.stringify(view);
    for (let k = 0; k < 8; k++) {
      const r = rng(seedFrom('determinize', i, k));
      const world = determinize(view, seat, () => r.next());
      if (JSON.stringify(view) !== before) throw new Error(`${game.id}: determinize changed the view it was given (state ${i}).`);
      if (!sameJson(still(see(world)), still(view))) {
        throw new Error(`${game.id}: determinize imagined a world that seat ${seat} knows to be wrong (state ${i}, try ${k}).`);
      }
    }
  });
}

// ---- Tiny games -----------------------------------------------------------------------------------------------

type Tiny<S, M> = TableGame<S, M, any, any>;
const win = (winner: Seat, reason: string): Outcome => ({ kind: 'win', winner, reason });
const illegal = (): never => {
  throw new Error('That move is not on the table.');
};

export interface NimState { pile: number; turn: Seat; last: Seat | null }
export interface NimMove { take: number }

function pebbles(id: string, bonusFor: number | null): Tiny<NimState, NimMove> {
  const game: Tiny<NimState, NimMove> = {
    id, version: 1,
    setup: (rules, _seed, ctx) => ({ pile: rules.pile, turn: ctx.firstSeat, last: null }),
    toMove: (s) => (s.pile === 0 ? null : s.turn),
    legalMoves: (s, seat) =>
      (game.toMove(s) === seat ? [1, 2, 3].filter((take) => take <= s.pile).map((take) => ({ take })) : []),
    apply(s, m, seat) {
      if (game.toMove(s) !== seat || ![1, 2, 3].includes(m.take) || m.take > s.pile) return illegal();
      const again = m.take === bonusFor;
      return {
        state: { pile: s.pile - m.take, turn: again ? seat : other(seat), last: seat },
        events: [{ t: 'take', seat, take: m.take }],
      };
    },
    outcome: (s) => (s.pile === 0 && s.last !== null ? win(s.last, 'took the last pebble') : null),
    describe: (e, names) => `${names[e.seat as Seat]} takes ${e.take}.`,
    encode: (m) => String(m.take),
    decode: (t) => ({ take: Number(t) }),
  };
  return game;
}

export interface TicState { cells: (Seat | null)[]; turn: Seat }
export interface TicMove { cell: number }
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const;

const ticTacToe: Tiny<TicState, TicMove> = {
  id: 'table-fixture-three', version: 1,
  setup: () => ({ cells: Array<Seat | null>(9).fill(null), turn: 0 }),
  toMove: (s) => (ticTacToe.outcome(s) ? null : s.turn),
  legalMoves: (s, seat) =>
    (ticTacToe.toMove(s) === seat ? s.cells.flatMap((c, cell) => (c === null ? [{ cell }] : [])) : []),
  apply(s, m, seat) {
    if (ticTacToe.toMove(s) !== seat || s.cells[m.cell] !== null) return illegal();
    const cells = s.cells.slice();
    cells[m.cell] = seat;
    return { state: { cells, turn: other(seat) }, events: [{ t: 'mark', seat, cell: m.cell }] };
  },
  outcome(s) {
    for (const [a, b, c] of LINES) {
      const owner = s.cells[a];
      if (owner !== null && owner !== undefined && owner === s.cells[b] && owner === s.cells[c]) return win(owner, 'three in a line');
    }
    return s.cells.includes(null) ? null : { kind: 'draw', reason: 'full' };
  },
  describe: (e, names) => `${names[e.seat as Seat]} marks square ${Number(e.cell) + 1}.`,
  encode: (m) => String(m.cell),
  decode: (t) => ({ cell: Number(t) }),
};

export interface LadderState { scores: number[]; turn: Seat; picked: number | null }
export interface LadderMove { rung: number }

const ladder: Tiny<LadderState, LadderMove> = {
  id: 'table-fixture-ladder', version: 1,
  setup: (rules, _seed, ctx) => ({ scores: rules.scores, turn: ctx.firstSeat, picked: null }),
  toMove: (s) => (s.picked === null ? s.turn : null),
  legalMoves: (s, seat) => (ladder.toMove(s) === seat ? s.scores.map((_, rung) => ({ rung })) : []),
  apply(s, m, seat) {
    if (ladder.toMove(s) !== seat || s.scores[m.rung] === undefined) return illegal();
    return { state: { ...s, picked: m.rung }, events: [{ t: 'step', seat, rung: m.rung }] };
  },
  outcome: (s) => (s.picked === null ? null : win(s.turn, 'stepped off')),
  describe: (e, names) => `${names[e.seat as Seat]} steps on rung ${Number(e.rung) + 1}.`,
  encode: (m) => String(m.rung),
  decode: (t) => ({ rung: Number(t) }),
};
/** The score function that goes with `fixtures.ladder`. */
export const ladderScore = (s: LadderState, m: LadderMove): number => s.scores[m.rung]!;

export interface EndlessState { path: number; turn: Seat }
export interface EndlessMove { way: number }

/** Never ends. `onApply` lets a test charge a fake clock for every position visited. */
export function makeEndless(onApply?: () => void): Tiny<EndlessState, EndlessMove> {
  return {
    id: 'table-fixture-endless', version: 1,
    setup: (_rules, _seed, ctx) => ({ path: 1, turn: ctx.firstSeat }),
    toMove: (s) => s.turn,
    legalMoves: (s, seat) => (s.turn === seat ? [0, 1, 2, 3, 4, 5].map((way) => ({ way })) : []),
    apply(s, m, seat) {
      onApply?.();
      return { state: { path: seedFrom(s.path, m.way), turn: other(seat) }, events: [{ t: 'walk', seat, way: m.way }] };
    },
    outcome: () => null,
    describe: (e, names) => `${names[e.seat as Seat]} wanders on.`,
    encode: (m) => String(m.way),
    decode: (t) => ({ way: Number(t) }),
  };
}
/** An arbitrary but repeatable evaluation for `fixtures.endless`, antisymmetric between the seats. */
export const endlessScore = (s: EndlessState, seat: Seat): number => ((s.path % 401) - 200) * (seat === 0 ? 1 : -1);

const HIDDEN = -1; // the value of table-core-kit's HIDDEN; that kit is never imported at run time from here
export interface PeekState { secret: number; guess: number | null }
export interface PeekMove { guess: number }

const peek: Tiny<PeekState, PeekMove> = {
  id: 'table-fixture-peek', version: 1,
  setup: (rules) => ({ secret: rules.secret, guess: null }),
  toMove: (s) => (s.guess === null ? 0 : null),
  legalMoves: (s, seat) => (peek.toMove(s) === seat ? [1, 2, 3, 4, 5].map((guess) => ({ guess })) : []),
  apply(s, m, seat) {
    if (peek.toMove(s) !== seat) return illegal();
    return { state: { ...s, guess: m.guess }, events: [{ t: 'guess', seat, guess: m.guess }] };
  },
  outcome: (s) => (s.guess === null ? null : win(s.guess === s.secret ? 0 : 1, 'the number is out')),
  viewFor: (s, viewer) => (viewer === 1 || s.guess !== null ? s : { ...s, secret: HIDDEN }),
  describe: (e, names) => `${names[e.seat as Seat]} guesses ${e.guess}.`,
  encode: (m) => String(m.guess),
  decode: (t) => ({ guess: Number(t) }),
};

export interface RollerState { cur: SeedCursor; totals: [number, number]; turn: Seat; target: number }
export interface RollerMove { t: 'roll' | 'pass' }

const roller: Tiny<RollerState, RollerMove> = {
  id: 'table-fixture-roller', version: 1,
  setup: (rules, seed, ctx) => ({ cur: seed, totals: [0, 0], turn: ctx.firstSeat, target: rules.target ?? 20 }),
  toMove: (s) => (roller.outcome(s) ? null : s.turn),
  legalMoves: (s, seat) => (roller.toMove(s) === seat ? [{ t: 'roll' }, { t: 'pass' }] : []),
  apply(s, m, seat) {
    if (roller.toMove(s) !== seat) return illegal();
    if (m.t === 'pass') return { state: { ...s, turn: other(seat) }, events: [{ t: 'pass', seat }] };
    const value = rng(seedFrom(s.cur.seed, s.cur.n)).int(1, 6);
    const totals: [number, number] = [s.totals[0], s.totals[1]];
    totals[seat] += value;
    return {
      state: { ...s, cur: { seed: s.cur.seed, n: s.cur.n + 1 }, totals, turn: other(seat) },
      events: [{ t: 'roll', seat, value }],
    };
  },
  outcome: (s) => (s.totals[0] >= s.target ? win(0, 'got there first') : s.totals[1] >= s.target ? win(1, 'got there first') : null),
  reveals: (_s, m) => m.t === 'roll',
  describe: (e, names) => (e.t === 'roll' ? `${names[e.seat as Seat]} rolls ${e.value}.` : `${names[e.seat as Seat]} passes.`),
  encode: (m) => m.t,
  decode: (t) => ({ t: t as RollerMove['t'] }),
};

/** Seven tiny games, each a real `TableGame`, for testing bots and anything that runs one. */
export const fixtures: {
  nim: TableGame<NimState, NimMove, any, any>;
  ticTacToe: TableGame<TicState, TicMove, any, any>;
  ladder: TableGame<LadderState, LadderMove, any, any>;
  bonusTurn: TableGame<NimState, NimMove, any, any>;
  endless: TableGame<EndlessState, EndlessMove, any, any>;
  peek: TableGame<PeekState, PeekMove, any, any>;
  roller: TableGame<RollerState, RollerMove, any, any>;
} = {
  nim: /* @__PURE__ */ pebbles('table-fixture-nim', null),
  ticTacToe,
  ladder,
  bonusTurn: /* @__PURE__ */ pebbles('table-fixture-bonus-turn', 2),
  endless: /* @__PURE__ */ makeEndless(),
  peek,
  roller,
};
