// From a ranked search result to one believable move (slips, noise, ties), and how long to seem to think.
import { DECISIVE, WIN } from './types';
import type { LevelTuning, Ranked } from './types';
import { bell, chance, pickOne } from './rand';
import { spanOf } from './levels';

export interface Choice<M> {
  move: M;
  blundered: boolean;
  nudged: boolean;
}

const SLIP_WEIGHTS = [4, 3, 2, 1];

/** Every draw comes from the 'choose' stream in a fixed order, so timing can never change the outcome. */
export function humanize<M>(ranked: Ranked<M>, tune: LevelTuning, rand: () => number): Choice<M> {
  const list = ranked.moves;
  const best = list[0]!;
  const slip = chance(rand, tune.blunderRate);
  if (list.length === 1 || !ranked.scored) return { move: best.move, blundered: false, nudged: false };

  // A win on the board is always taken: declining one reads as throwing the game.
  if (best.score >= WIN - 1) {
    const wins = list.filter((c) => c.score >= WIN - 1);
    return { move: pickOne(rand, wins).move, blundered: false, nudged: false };
  }

  if (slip) {
    const span = spanOf(tune);
    // Short of BLUNDER_ANY, a slip never walks into a loss already seen, nor from a slow loss into a faster one.
    const spareLosses = span < 1e8;
    const slips = list
      .filter((c) => c !== best && c.exact && c.score < best.score && c.score >= best.score - span)
      .filter((c) => !(spareLosses && c.score <= -DECISIVE))
      .slice(0, SLIP_WEIGHTS.length);
    if (slips.length > 0) {
      const total = SLIP_WEIGHTS.slice(0, slips.length).reduce((a, b) => a + b, 0);
      let at = rand() * total;
      let i = 0;
      while (i < slips.length - 1 && at >= SLIP_WEIGHTS[i]!) at -= SLIP_WEIGHTS[i++]!;
      return { move: slips[i]!.move, blundered: true, nudged: false };
    }
  }

  let top = -Infinity;
  let tied: typeof list = [];
  for (const c of list) {
    const noise = tune.evalNoise > 0 && Math.abs(c.score) < DECISIVE ? bell(rand) * tune.evalNoise : 0;
    // An inexact score is only an upper bound, so such a move is never chosen; its draws still happen.
    if (!c.exact && c !== best) continue;
    const score = c.score + noise;
    if (score > top) {
      top = score;
      tied = [c];
    } else if (score === top) tied.push(c);
  }
  const played = tied.length > 1 ? pickOne(rand, tied) : tied[0]!;
  return { move: played.move, blundered: false, nudged: played !== best };
}

export const SHORT_BEAT_MS = 250;

/** The thinking beat at pace 1, for a decision with more than one legal move. `u` is a draw from 'delay'. */
export function thinkingBeat(top: { score: number }[], gap: number | null, tune: LevelTuning, u: number): number {
  const [short, long] = tune.thinkMs;
  if (top.length === 0) return short + u * (long - short); // an unscored policy move
  if (top[0]!.score >= WIN - 1) return short;
  // A single remaining candidate is as obvious as a runaway best move.
  const difficulty = gap === null ? 0 : 1 - Math.min(1, Math.max(0, gap / 300));
  return short + (0.35 * u + 0.65 * difficulty) * (long - short);
}
