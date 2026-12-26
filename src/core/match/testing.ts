// Property-style test harness for game authors. Pure (no React, no SDK, no test-runner import): call it inside
// a test and it throws an Error describing the first broken invariant.
//
//   import { testGame } from '@/core/match/testing';
//   it('survives random playouts', () => { testGame(game, { randomPlayouts: 200 }); });
import { AI_LEVELS, AI_PLAYER, isIllegalMove, type AiLevel, type Game, type MatchDoc, type Players, type Seat, type Turn } from './game';
import { applyBoth, applyMove, checkSealedMove, clone, createMatch, otherSeat } from './logic';
import { createRng, matchRng, type MatchRng } from './rng';

export interface TestGameOptions<S, M, C> {
  /** How many random games to play. Default 50. */
  randomPlayouts?: number;
  /** Seed of the whole run — a failure message names the playout seed so you can replay it. Default: the game id. */
  seed?: string;
  /** Config(s) to play with; several are cycled through. Default: `game.defaultConfig`. */
  config?: C | C[];
  /** Every legal move of a seat. Default: `game.moves`. */
  moves?: (state: S, seat: Seat) => M[];
  /**
   * For games whose moves cannot be listed (free text, huge spaces): return one candidate move. Candidates the
   * game refuses with IllegalMove are re-drawn (up to 200 times per turn).
   */
  sample?: (state: S, seat: Seat, rng: MatchRng) => M;
  /** A playout must finish within this many moves. Default 500. */
  maxMoves?: number;
  /** Do not fail when a playout hits `maxMoves` (games that can legitimately go on forever). Default false. */
  allowUnfinished?: boolean;
  /** Check `game.ai` at these levels on every position of every 5th playout. Default: all of `game.aiLevels`. */
  aiLevels?: readonly AiLevel[];
  /** Require the game's own `move()` to refuse the seat that is not to move. Default true. */
  strictTurns?: boolean;
  /** Your own invariant, run on every position (throw to fail). */
  check?: (state: S, match: MatchDoc<S, M, C>) => void;
}

export interface TestGameReport {
  playouts: number;
  moves: number;
  /** Wins by seat (versus games). */
  wins: [number, number];
  draws: number;
  coopWins: number;
  coopLosses: number;
  unfinished: number;
  shortest: number;
  longest: number;
  aiMovesChecked: number;
}

const PLAYERS: Players = ['member-a', 'member-b'];
/** A little below the SDK's 64 KB, which counts bytes: leaves room for longer ids and accents. */
const MAX_DOC = 56 * 1024;

function describe(value: unknown): string {
  try {
    const text = JSON.stringify(value);
    return text.length > 300 ? `${text.slice(0, 300)}…` : text;
  } catch {
    return String(value);
  }
}

/** Throws when a value would not survive being stored in a document (JSON) unchanged. */
export function assertJson(value: unknown, path = 'state'): void {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${path} is ${value}: only finite numbers survive syncing`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => {
      if (item === undefined) throw new Error(`${path}[${i}] is undefined: it would turn into null when synced`);
      assertJson(item, `${path}[${i}]`);
    });
    return;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error(`${path} is a ${proto?.constructor?.name ?? 'class instance'}: state must be plain JSON (no Map, Set, Date or classes)`);
    }
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (item === undefined) continue; // dropped on sync, harmless
      assertJson(item, `${path}.${key}`);
    }
    return;
  }
  throw new Error(`${path} is a ${typeof value}: state must be plain JSON`);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value as Record<string, unknown>)) deepFreeze(item);
  }
  return value;
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Plays random legal games through the same code path the kit uses on phones and asserts, on every position:
 *
 * - `setup` and `move` are deterministic for a seed, never change their input, and return plain JSON;
 * - the match document stays small enough to be stored;
 * - `turn` is 0, 1, 'both' or null, the seat to move always has a move, and `turn` is null exactly when
 *   `result` is set;
 * - the seat that is not to move gets an IllegalMove from the game's own `move` (unless `strictTurns: false`);
 * - once a result is set it stays the same and every further move is refused with IllegalMove;
 * - results are well-formed (winner 0 | 1 | 'draw', or 'both' | 'nobody' for co-op; scores are two numbers);
 * - in simultaneous turns each seat's half is valid on its own and the pair applies in seat order;
 * - `ai` (when present) returns a legal move at every level, deterministically, without changing the state;
 * - every playout ends within `maxMoves`.
 *
 * Moves come from `options.moves`, else `game.moves`, else `options.sample`, else `game.ai` at 'easy'.
 */
export function testGame<S, M, C>(game: Game<S, M, C>, options: TestGameOptions<S, M, C> = {}): TestGameReport {
  const playouts = options.randomPlayouts ?? 50;
  const maxMoves = options.maxMoves ?? 500;
  const strict = options.strictTurns ?? true;
  const listMoves = options.moves ?? game.moves;
  const aiLevels = game.ai ? (options.aiLevels ?? game.aiLevels ?? AI_LEVELS) : [];
  if (!listMoves && !options.sample && !game.ai) {
    throw new Error(
      `testGame(${game.id}): give the game a moves(state, seat) function (or pass options.moves / options.sample) so random games can be played`,
    );
  }
  const configs: C[] = Array.isArray(options.config)
    ? options.config
    : [(options.config ?? game.defaultConfig ?? {}) as C];
  const report: TestGameReport = {
    playouts: 0,
    moves: 0,
    wins: [0, 0],
    draws: 0,
    coopWins: 0,
    coopLosses: 0,
    unfinished: 0,
    shortest: Infinity,
    longest: 0,
    aiMovesChecked: 0,
  };
  const runSeed = options.seed ?? game.id;

  for (let p = 0; p < playouts; p++) {
    const seed = `${runSeed}:${p}`;
    const where = (match: MatchDoc<S, M, C>) => `[${game.id} playout seed "${seed}", move ${match.moveCount}]`;
    const rng = createRng(`${seed}/playout`);
    const config = configs[p % configs.length];
    const input = { players: PLAYERS, config, seed, now: 1_000, by: PLAYERS[0], aiLevel: null, seriesId: 'test' };

    let match = createMatch(game, input);
    assertJson(match.state, 'setup() state');
    if (!same(match.state, createMatch(game, input).state)) {
      throw new Error(`[${game.id}] setup() is not deterministic: the same seed gave two different states`);
    }
    if (match.status !== 'active') throw new Error(`[${game.id}] setup() produced a game that is already over`);

    const checkPosition = (m: MatchDoc<S, M, C>) => {
      const turn = game.turn(m.state) as Turn;
      const result = game.result(m.state);
      if (turn !== 0 && turn !== 1 && turn !== 'both' && turn !== null) {
        throw new Error(`${where(m)} turn() returned ${describe(turn)} — it must be 0, 1, 'both' or null`);
      }
      if (result && turn !== null) throw new Error(`${where(m)} result() is set but turn() still returns ${describe(turn)}; it must be null when the game is over`);
      if (!result && turn === null) throw new Error(`${where(m)} turn() is null but result() is null too: a finished game needs a result`);
      if (result) {
        const allowed = game.coop ? ['both', 'nobody'] : [0, 1, 'draw'];
        if (!allowed.includes(result.winner as never)) {
          throw new Error(`${where(m)} result().winner is ${describe(result.winner)} — expected one of ${describe(allowed)}`);
        }
        if (result.scores !== undefined && !(Array.isArray(result.scores) && result.scores.length === 2 && result.scores.every((n) => Number.isFinite(n)))) {
          throw new Error(`${where(m)} result().scores must be two numbers, got ${describe(result.scores)}`);
        }
        assertJson(result, 'result()');
      }
      if (game.summary) {
        const line = game.summary(m.state);
        if (typeof line !== 'string') throw new Error(`${where(m)} summary() must return a string`);
      }
      const size = JSON.stringify(m).length;
      if (size > MAX_DOC) {
        throw new Error(`${where(m)} the match document has grown to ${Math.round(size / 1024)} KB; documents hold at most 64 KB. Store less in the state or lower historyLimit`);
      }
      options.check?.(m.state, m);
    };

    const candidates = (m: MatchDoc<S, M, C>, seat: Seat): M[] => {
      if (listMoves) return listMoves(clone(m.state), seat);
      return [];
    };

    const pickMove = (m: MatchDoc<S, M, C>, seat: Seat): M => {
      const isLegal = (move: M): boolean => {
        try {
          if (m.turn === 'both') checkSealedMove(game, m, move, seat, 2_000);
          else applyMove(game, m, move, seat, { now: 2_000, by: PLAYERS[seat] });
          return true;
        } catch (err) {
          if (isIllegalMove(err)) return false;
          throw err;
        }
      };
      if (listMoves) {
        const list = candidates(m, seat);
        if (!Array.isArray(list) || list.length === 0) {
          throw new Error(`${where(m)} turn() says seat ${seat} is to move, but moves() lists no move for it. State: ${describe(m.state)}`);
        }
        const move = rng.pick(list);
        if (!isLegal(move)) throw new Error(`${where(m)} moves() listed ${describe(move)} for seat ${seat}, but move() refuses it`);
        return move;
      }
      if (options.sample) {
        for (let tries = 0; tries < 200; tries++) {
          const move = options.sample(clone(m.state), seat, rng);
          if (isLegal(move)) return move;
        }
        throw new Error(`${where(m)} options.sample gave no legal move for seat ${seat} in 200 tries`);
      }
      const move = (game.ai as NonNullable<typeof game.ai>)(clone(m.state), seat, 'easy', rng.fork(`m${m.moveCount}`));
      if (!isLegal(move)) throw new Error(`${where(m)} ai() returned the illegal move ${describe(move)} for seat ${seat}`);
      return move;
    };

    const checkAi = (m: MatchDoc<S, M, C>, seat: Seat) => {
      if (!game.ai) return;
      for (const level of aiLevels) {
        const frozen = deepFreeze(clone(m.state));
        const before = JSON.stringify(frozen);
        let move: M;
        try {
          move = game.ai(frozen, seat, level, matchRng(m.seed, m.moveCount).fork(`ai${seat}`));
        } catch (err) {
          throw new Error(`${where(m)} ai(${level}) threw for seat ${seat}: ${(err as Error).message}`);
        }
        if (JSON.stringify(frozen) !== before) throw new Error(`${where(m)} ai(${level}) changed the state it was given`);
        const again = game.ai(clone(m.state), seat, level, matchRng(m.seed, m.moveCount).fork(`ai${seat}`));
        if (!same(move, again)) throw new Error(`${where(m)} ai(${level}) is not deterministic for the same state and rng`);
        try {
          if (m.turn === 'both') checkSealedMove(game, m, move, seat, 2_000);
          else applyMove(game, m, move, seat, { now: 2_000, by: AI_PLAYER });
        } catch (err) {
          if (isIllegalMove(err)) throw new Error(`${where(m)} ai(${level}) returned the illegal move ${describe(move)} for seat ${seat}: ${err.message}`);
          throw err;
        }
        report.aiMovesChecked++;
      }
    };

    /** Run game.move directly with a frozen input: purity, determinism, JSON output. */
    const checkPurity = (m: MatchDoc<S, M, C>, move: M, seat: Seat) => {
      const frozen = deepFreeze(clone(m.state));
      const before = JSON.stringify(frozen);
      let out: S;
      try {
        out = game.move(frozen, clone(move), seat, { rng: matchRng(m.seed, m.moveCount), now: 2_000 });
      } catch (err) {
        if (err instanceof TypeError) {
          throw new Error(`${where(m)} move() tried to change the state it was given (${err.message}). Return a new state instead.`);
        }
        throw err;
      }
      if (JSON.stringify(frozen) !== before) throw new Error(`${where(m)} move() changed the state it was given`);
      assertJson(out, 'move() state');
      const again = game.move(clone(m.state), clone(move), seat, { rng: matchRng(m.seed, m.moveCount), now: 2_000 });
      if (!same(out, again)) throw new Error(`${where(m)} move() is not deterministic: the same move, state and rng gave two different states`);
    };

    const checkOutOfTurn = (m: MatchDoc<S, M, C>, mover: Seat, move: M) => {
      if (!strict) return;
      const wrong = otherSeat(mover);
      const tries: M[] = [move];
      if (listMoves) {
        try {
          const own = listMoves(clone(m.state), wrong);
          if (Array.isArray(own) && own.length > 0) tries.push(own[0]);
        } catch {
          /* moves() may not support the idle seat */
        }
      }
      for (const attempt of tries) {
        let accepted = false;
        try {
          game.move(clone(m.state), clone(attempt), wrong, { rng: matchRng(m.seed, m.moveCount), now: 2_000 });
          accepted = true;
        } catch (err) {
          if (!isIllegalMove(err)) {
            throw new Error(`${where(m)} move() threw ${(err as Error).name}: "${(err as Error).message}" for seat ${wrong} moving out of turn — throw IllegalMove instead`);
          }
        }
        if (accepted) {
          throw new Error(`${where(m)} move() accepted ${describe(attempt)} from seat ${wrong} although it is seat ${mover}'s turn. Start move() with: if (turn(state) !== seat) throw new IllegalMove('Not your turn')`);
        }
      }
    };

    checkPosition(match);
    let lastMove: { move: M; seat: Seat } | null = null;
    const withAi = aiLevels.length > 0 && p % 5 === 0;
    while (match.status === 'active' && match.moveCount < maxMoves) {
      const turn = match.turn;
      if (turn === 'both') {
        const m0 = pickMove(match, 0);
        const m1 = pickMove(match, 1);
        if (withAi) {
          checkAi(match, 0);
          checkAi(match, 1);
        }
        checkPurity(match, m0, 0);
        checkPurity(match, m1, 1);
        match = applyBoth(game, match, [m0, m1], { now: 2_000 + match.moveCount, by: PLAYERS[0] });
        lastMove = { move: m1, seat: 1 };
      } else {
        const seat = turn as Seat;
        if (withAi) checkAi(match, seat);
        const move = pickMove(match, seat);
        checkPurity(match, move, seat);
        checkOutOfTurn(match, seat, move);
        match = applyMove(game, match, move, seat, { now: 2_000 + match.moveCount, by: PLAYERS[seat] });
        lastMove = { move, seat };
      }
      report.moves++;
      checkPosition(match);
    }

    report.playouts++;
    if (match.status === 'active') {
      if (!options.allowUnfinished) {
        throw new Error(`[${game.id} playout seed "${seed}"] the game was still running after ${maxMoves} moves — raise maxMoves, or pass allowUnfinished if that is expected`);
      }
      report.unfinished++;
      continue;
    }
    report.shortest = Math.min(report.shortest, match.moveCount);
    report.longest = Math.max(report.longest, match.moveCount);
    const result = match.result;
    if (!result) throw new Error(`${where(match)} the match finished without a result`);
    if (result.winner === 0 || result.winner === 1) report.wins[result.winner]++;
    else if (result.winner === 'draw') report.draws++;
    else if (result.winner === 'both') report.coopWins++;
    else report.coopLosses++;

    // The result is stable and the finished game refuses every further move.
    const final = match;
    if (!same(game.result(final.state), game.result(clone(final.state)))) {
      throw new Error(`${where(final)} result() gave two different answers for the same finished state`);
    }
    const after: { move: M; seat: Seat }[] = [];
    if (lastMove) after.push(lastMove, { move: lastMove.move, seat: otherSeat(lastMove.seat) });
    if (listMoves) {
      for (const seat of [0, 1] as Seat[]) {
        try {
          for (const move of listMoves(clone(final.state), seat).slice(0, 3)) after.push({ move, seat });
        } catch {
          /* moves() may not support finished states */
        }
      }
    }
    for (const { move, seat } of after) {
      let next: S | undefined;
      try {
        next = game.move(clone(final.state), clone(move), seat, { rng: matchRng(final.seed, final.moveCount), now: 9_000 });
      } catch (err) {
        if (isIllegalMove(err)) continue;
        throw new Error(`${where(final)} move() threw ${(err as Error).name}: "${(err as Error).message}" on a finished game — throw IllegalMove instead`);
      }
      throw new Error(
        `${where(final)} move() accepted ${describe(move)} from seat ${seat} after the game was over` +
          (same(game.result(next as S), result) ? '' : ' and the result changed') +
          `. Start move() with: if (result(state)) throw new IllegalMove('The game is over')`,
      );
    }
  }
  if (report.shortest === Infinity) report.shortest = 0;
  return report;
}

/**
 * Replays a list of moves through the kit's pipeline and returns the resulting match document — handy for
 * golden-position tests: `expect(replay(game, [[0, a], [1, b]]).state).toEqual(...)`.
 */
export function replay<S, M, C>(
  game: Game<S, M, C>,
  moves: readonly (readonly [Seat, M])[],
  options: { seed?: string; config?: C; players?: Players } = {},
): MatchDoc<S, M, C> {
  let match = createMatch(game, {
    players: options.players ?? PLAYERS,
    config: (options.config ?? game.defaultConfig ?? {}) as C,
    seed: options.seed ?? 'replay',
    now: 1_000,
    by: (options.players ?? PLAYERS)[0],
    aiLevel: null,
    seriesId: 'replay',
  });
  for (const [seat, move] of moves) {
    match = applyMove(game, match, move, seat, { now: 1_000 + match.moveCount + 1, by: match.players[seat] });
  }
  return match;
}
