// The recap (what each move left on the table) and the co-op par. Both run in slices so a phone never freezes.
import { mulberry32 } from './bag';
import { botMove, rackQuality } from './bot';
import { searchMoves } from './search';
import { applyMove, finalScores, newGame, replay } from './state';
import type {
  AnalysisJob, CoopRating, GameAnalysis, Move, MoveReview, ParRun, Seat, SeatReview, TileLexicon, TileMode, TileState,
} from './types';
import { checkStructure } from './validate';

/** A gap smaller than this is not worth a sigh. */
const MISS_THRESHOLD = 8;
const PAR_SALT = 0x0774e12a;
const PAR_FLOOR = 100;
/** Share of the level 2 self-play total that makes a fair par. Measured: see README, "Par level". */
export const PAR_FACTOR = 1.1;

function reviewSeat(perMove: readonly MoveReview[], seat: Seat): SeatReview {
  const mine = perMove.filter((r) => r.seat === seat);
  const played = mine.reduce((sum, r) => sum + r.playedScore, 0);
  const possible = mine.reduce((sum, r) => sum + r.bestScore, 0);
  const luck = mine.reduce((sum, r) => sum + r.rackQuality, 0);
  return {
    turns: mine.length,
    played,
    possible,
    found: possible === 0 ? 100 : Math.round((100 * played) / possible),
    luck: mine.length === 0 ? 0 : Math.round(luck / mine.length),
  };
}

/** Reviews a game one move per `step()`. Throws `TileReplayError` straight away when the log is corrupt. */
export function createAnalysis(
  seed: number,
  mode: TileMode,
  moves: readonly Move[],
  lex: TileLexicon,
): AnalysisJob {
  const { history } = replay(seed, mode, moves);
  const perMove: MoveReview[] = [];
  let state = newGame(seed, mode);
  let bestMissed: GameAnalysis['bestMissed'] = null;

  const step = (): boolean => {
    const index = perMove.length;
    const played = history[index];
    if (!played) return false;
    const { seat, score } = played;
    const search = searchMoves(state, lex, { limit: 1 });
    const best = search.moves[0];
    const bestScore = Math.max(best?.score ?? 0, score);
    const gap = bestScore - score;
    perMove.push({
      index,
      seat,
      kind: played.move.kind,
      playedScore: score,
      bestScore,
      gap,
      rackQuality: rackQuality(state.racks[seat]),
      searchComplete: search.complete,
    });
    if (best && gap >= MISS_THRESHOLD && gap > (bestMissed?.gap ?? 0)) {
      bestMissed = { index, seat, played, best, gap };
    }
    state = applyMove(state, played);
    return perMove.length < history.length;
  };

  return {
    total: history.length,
    get done() {
      return perMove.length;
    },
    step,
    result() {
      while (step());
      return {
        perMove: perMove.slice(),
        bestMissed,
        bySeat: [reviewSeat(perMove, 0), reviewSeat(perMove, 1)],
        coopPar: null,
      };
    },
  };
}

/** The whole recap at once: seconds of work on a phone. On a screen use `createAnalysis`. */
export function analyseGame(
  seed: number,
  mode: TileMode,
  moves: readonly Move[],
  lex: TileLexicon,
  opts: { includePar?: boolean } = {},
): GameAnalysis {
  const analysis = createAnalysis(seed, mode, moves, lex).result();
  return opts.includePar ? { ...analysis, coopPar: coopPar(seed, lex) } : analysis;
}

/** Plays the seed with a level 2 bot in both seats, one turn per `step()`, and turns the total into a par. */
export function createParRun(seed: number, lex: TileLexicon): ParRun {
  const rng = mulberry32((seed ^ PAR_SALT) >>> 0);
  let state: TileState = newGame(seed, 'coop');

  const step = (): boolean => {
    if (state.phase === 'over') return false;
    const check = checkStructure(state, botMove(state, lex, 2, rng));
    if (!check.ok) throw new Error(`Par run: the bot made an illegal move (${check.reason})`);
    state = applyMove(state, check.scored);
    return state.phase !== 'over';
  };

  return {
    step,
    get turns() {
      return state.history.length;
    },
    result() {
      while (step());
      return parFromTotal(finalScores(state).shared ?? 0);
    },
  };
}

export function parFromTotal(total: number): number {
  return Math.max(PAR_FLOOR, 5 * Math.floor((PAR_FACTOR * total) / 5));
}

/** Compute once per game and store it: a par depends on the dictionary build, so phones never compare their own. */
export function coopPar(seed: number, lex: TileLexicon): number {
  return createParRun(seed, lex).result();
}

export function coopRating(shared: number, par: number): CoopRating {
  if (shared * 100 >= par * 125) return 'spring-tide';
  if (shared >= par) return 'high-tide';
  if (shared * 100 >= par * 70) return 'flow';
  return 'ebb';
}
