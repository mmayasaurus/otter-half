// Test helpers for rules files (spec 3.8 and 4.1), and the replay used by history, undo and Fair Shake. Pure.
import { canonicalJson, jsonProblem } from './seal';
import { nextInt } from './seed';
import { IllegalMoveError, otherSeat } from './types';
import type { HeadStart, Seat, SeedCursor, TableEvent, TableGame } from './types';

type AnyGame<S, M> = TableGame<S, M, any, any>;

export interface TaggedMove<M> {
  seat: Seat;
  move: M;
}

export interface ReplayStep<S, M> {
  seat: Seat;
  move: M;
  before: S;
  state: S;
  events: TableEvent[];
}

function isTagged<M>(m: M | TaggedMove<M>): m is TaggedMove<M> {
  if (typeof m !== 'object' || m === null) return false;
  const keys = Object.keys(m);
  const seat = (m as { seat?: unknown }).seat;
  return keys.length === 2 && 'move' in m && (seat === 0 || seat === 1);
}

export function encodeMove<M>(game: { encode?(m: M): string }, move: M): string {
  return game.encode ? game.encode(move) : JSON.stringify(move);
}

export function decodeMove<M>(game: { decode?(t: string): M }, text: string): M {
  return game.decode ? game.decode(text) : (JSON.parse(text) as M);
}

/** Plays a list of moves from the start and keeps every step. Throws whatever the rules throw. */
export function replaySteps<S, M>(
  game: AnyGame<S, M>,
  rules: unknown,
  seed: string,
  first: Seat,
  moves: readonly (M | TaggedMove<M>)[],
  headStart?: HeadStart,
): { start: S; steps: ReplayStep<S, M>[] } {
  const start = game.setup(rules, { seed, n: 0 }, headStart ? { firstSeat: first, headStart } : { firstSeat: first });
  const steps: ReplayStep<S, M>[] = [];
  let state = start;
  for (const entry of moves) {
    let seat: Seat;
    let move: M;
    if (isTagged(entry)) ({ seat, move } = entry);
    else {
      const next = game.toMove(state);
      if (next === null) throw new Error(`replay: the game was over before move ${steps.length + 1}`);
      if (next === 'both') throw new Error(`replay: move ${steps.length + 1} is in a 'both' phase: pass { seat, move }`);
      seat = next;
      move = entry;
    }
    const applied = game.apply(state, move, seat);
    steps.push({ seat, move, before: state, state: applied.state, events: applied.events });
    state = applied.state;
  }
  return { start, steps };
}

/** The position after a list of moves. Moves in a 'both' phase must be tagged with their seat. */
export function replay<S, M>(
  game: AnyGame<S, M>,
  rules: unknown,
  seed: string,
  first: Seat,
  moves: (M | TaggedMove<M>)[],
  headStart?: HeadStart,
): S {
  const { start, steps } = replaySteps(game, rules, seed, first, moves, headStart);
  return steps.length ? steps[steps.length - 1]!.state : start;
}

export interface FuzzOptions<S> {
  games: number;
  rules: unknown;
  seed: string;
  maxCommits: number;
  firstSeat?: Seat;
  headStart?: HeadStart;
  invariant?(s: S): void;
}

export interface FuzzReport {
  /** Games that reached an outcome within `maxCommits`. */
  finished: number;
  /** Commits in the longest game. */
  longest: number;
  wins: [number, number];
  draws: number;
  together: number;
}

export const STATE_LIMIT_BYTES = 40 * 1024;
const MOVE_LIMIT = 200;
const NAMES: [string, string] = ['Sam', 'Robin'];

/**
 * Plays random games and checks the contract laws marked ✓ in the spec (4.1) at every position. Throws an Error
 * that names the broken law, the game number and the commit. Games that do not end are counted, not thrown.
 */
export function fuzzSelfPlay<S, M>(game: AnyGame<S, M>, o: FuzzOptions<S>): FuzzReport {
  const report: FuzzReport = { finished: 0, longest: 0, wins: [0, 0], draws: 0, together: 0 };

  for (let g = 0; g < o.games; g++) {
    let commit = 0;
    const broken = (law: string, detail: string): never => {
      throw new Error(`[table law ${law}] ${game.id}, game ${g + 1}, commit ${commit}: ${detail}`);
    };
    const checkJson = (value: unknown, what: string): string => {
      const bad = jsonProblem(value);
      if (bad) broken('1: pure and JSON-only', `${what}: ${bad}`);
      return JSON.stringify(value);
    };

    const seed = `${o.seed}/${g}`;
    let pick: SeedCursor = { seed: `${seed}/fuzz`, n: 0 };
    const draw = (max: number): number => {
      const [value, next] = nextInt(pick, max);
      pick = next;
      return value;
    };
    const first: Seat = o.firstSeat ?? ((g % 2) as Seat);
    const ctx = o.headStart ? { firstSeat: first, headStart: o.headStart } : { firstSeat: first };
    const rulesText = JSON.stringify(o.rules);

    let state = game.setup(o.rules, { seed, n: 0 }, ctx);
    let text = checkJson(state, 'setup() state');
    if (JSON.stringify(o.rules) !== rulesText) broken('1: pure and JSON-only', 'setup() changed the rules object');
    const played: TaggedMove<M>[] = [];

    const checkPosition = (): void => {
      if (text.length > STATE_LIMIT_BYTES) broken('1: pure and JSON-only', `the state is ${text.length} characters of JSON (limit ${STATE_LIMIT_BYTES})`);
      const toMove = game.toMove(state);
      const outcome = game.outcome(state);
      if (toMove === null && outcome === null) broken('4: turn order', 'toMove is null but there is no outcome');
      if (toMove !== null && outcome !== null) broken('4: turn order', `there is an outcome but toMove is ${toMove}`);
      for (const seat of [0, 1] as const) {
        const may = toMove === seat || toMove === 'both';
        const legal = game.legalMoves(state, seat);
        if (may && legal.length === 0) broken('4: turn order', `seat ${seat} is to move but has no legal move`);
        if (!may && legal.length > 0) broken('4: turn order', `seat ${seat} may not act but legalMoves is not empty`);
        const forced = game.forced?.(state, seat) ?? null;
        if (forced !== null) {
          const key = canonicalJson(forced);
          if (!may) broken('10: forced', `forced() returned a move for seat ${seat}, which is not to move`);
          if (!legal.some((m) => canonicalJson(m) === key)) broken('10: forced', `forced() returned ${key}, which is not in legalMoves`);
        }
      }
      if (game.viewFor) {
        for (const viewer of [0, 1, 'spectator'] as const) {
          const view = game.viewFor(state, viewer);
          const seen = checkJson(view, `viewFor(${viewer})`);
          if (JSON.stringify(game.viewFor(view, viewer)) !== seen) broken('8: viewFor', `viewFor(${viewer}) is not idempotent`);
        }
      }
      if (JSON.stringify(state) !== text) broken('1: pure and JSON-only', 'a query changed the state');
      o.invariant?.(state);
    };

    checkPosition();
    while (game.toMove(state) !== null && commit < o.maxCommits) {
      const toMove = game.toMove(state);
      const seat: Seat = toMove === 'both' ? (draw(2) as Seat) : (toMove as Seat);
      const legal = game.legalMoves(state, seat);
      const move = legal[draw(legal.length)]!;
      commit += 1;

      checkJson(move, 'a legal move');
      const code = encodeMove(game, move);
      if (typeof code !== 'string' || code.length > MOVE_LIMIT) broken('11: encode / decode', `an encoded move must be a string of at most ${MOVE_LIMIT} characters`);
      if (canonicalJson(decodeMove(game, code)) !== canonicalJson(move)) {
        broken('11: encode / decode', `decode(encode(m)) is not m for ${canonicalJson(move)}`);
      }
      if (toMove !== 'both') {
        // the right move from the wrong seat is the one illegal move every game has
        try {
          game.apply(state, move, otherSeat(seat));
          broken('6: illegal moves throw', `apply() accepted a move from seat ${otherSeat(seat)}, which is not to move`);
        } catch (err) {
          if (err instanceof Error && err.message.startsWith('[table law')) throw err;
          if (!(err instanceof IllegalMoveError)) broken('6: illegal moves throw', `apply() threw ${String(err)} instead of an IllegalMoveError`);
          else if (!err.reason) broken('6: illegal moves throw', 'the IllegalMoveError has no reason');
        }
      }

      const moveText = JSON.stringify(move);
      const revealing = game.reveals?.(state, move);
      if (revealing !== undefined && typeof revealing !== 'boolean') broken('7: reveals', 'reveals() must return a boolean');
      let applied: { state: S; events: TableEvent[] } | undefined;
      try {
        applied = game.apply(state, move, seat);
      } catch (err) {
        broken('6: illegal moves throw', `apply() refused ${moveText}, which legalMoves offered: ${String(err)}`);
      }
      const result = applied!;
      if (JSON.stringify(state) !== text) broken('1: pure and JSON-only', 'apply() changed its input state');
      if (JSON.stringify(move) !== moveText) broken('1: pure and JSON-only', 'apply() changed its move');
      const nextText = checkJson(result.state, 'apply() state');
      checkJson(result.events, 'apply() events');
      const again = game.apply(state, move, seat);
      if (JSON.stringify(again.state) !== nextText || JSON.stringify(again.events) !== JSON.stringify(result.events)) {
        broken('2: deterministic', 'the same move from the same state gave a different result');
      }
      for (const event of result.events) {
        for (const viewer of [0, 1, 'spectator'] as const) {
          const shown = game.eventFor ? game.eventFor(event, viewer) : event;
          if (shown === null) continue;
          let line = '';
          const { secret, ...open } = shown;
          const seen = game.eventFor || !game.viewFor || viewer === event.seat || secret === undefined ? shown : (open as TableEvent);
          try {
            line = game.describe(seen, NAMES);
          } catch (err) {
            broken('9: events', `describe() threw on "${event.t}" as seen by ${viewer}: ${String(err)}`);
          }
          if (typeof line !== 'string' || line.trim() === '') broken('9: events', `describe() gave no line for "${event.t}" as seen by ${viewer}`);
        }
      }
      played.push({ seat, move });
      state = result.state;
      text = nextText;
      checkPosition();
    }

    report.longest = Math.max(report.longest, commit);
    const outcome = game.outcome(state);
    if (outcome) {
      report.finished += 1;
      if (outcome.kind === 'win') report.wins[outcome.winner] += 1;
      else if (outcome.kind === 'draw') report.draws += 1;
      else report.together += 1;
    }
    // the whole game again from its seed and its encoded moves, as Fair Shake will do it (a sample is enough)
    if (g < 3 || g % 25 === 0) {
      const coded = played.map((m) => ({ seat: m.seat, move: decodeMove(game, encodeMove(game, m.move)) }));
      const end = replay(game, o.rules, seed, first, coded, o.headStart);
      if (canonicalJson(end) !== canonicalJson(state)) broken('2: deterministic', 'replaying the moves gave a different final state');
    }
  }
  return report;
}
