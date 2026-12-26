// Which sentence goes with which state. Pure, so the wording rules can be tested without rendering anything.
import { getVariant } from '../catalog';
import { copy, ordinalDay } from '../copy';
import { compareScores, formatGap, formatScore } from '../logic/scores';
import type { ChallengeView, DailyView, MemberId, RunOutcome, RunResult, ScoreSpec } from '../types';

const NEAR = 0.05;
const WHISKER = 0.02;

const share = (a: number, b: number): number => (Math.max(a, b) === 0 ? 0 : Math.abs(a - b) / Math.max(a, b));

/** The distance in words: the formatted gap, or "a hair" when it rounds away to nothing (two times 40 ms apart). */
export function gapWords(spec: ScoreSpec, a: number, b: number): string {
  const gap = formatGap(spec, a, b);
  return gap === formatGap(spec, 0, 0) ? copy.hair : gap;
}

export function bannerLine(view: ChallengeView): string {
  if (view.style === 'blind') return copy.chase.blindBanner;
  if (view.role === 'setter' || !view.theirs) return copy.chase.setPaceBanner;
  return copy.chase.strip(formatScore(getVariant(view.gameId, view.variantId).score, view.theirs.score), view.attemptsLeft);
}

/** The headline under the score. Before the outcome arrives it is the plain "washed ashore". */
export function resultLine(result: Pick<RunResult, 'score'>, spec: ScoreSpec, outcome: RunOutcome | undefined): string {
  if (outcome?.raftBest && outcome.previousBest !== undefined) return copy.results.raftBest;
  if (outcome?.personalBest) return outcome.previousBest === undefined ? copy.results.first : copy.results.best;
  const best = outcome?.previousBest;
  if (best !== undefined && best !== result.score && share(best, result.score) <= NEAR) {
    return copy.results.near(gapWords(spec, best, result.score));
  }
  const shown = formatScore(spec, result.score);
  return spec.unit === 'ms' ? copy.results.clock(shown) : copy.results.washed(shown);
}

/** The reveal's one sentence: credits both, never says who scored less. */
export function revealLine(view: ChallengeView, me: MemberId, partner: string): string {
  const spec = getVariant(view.gameId, view.variantId).score;
  const mine = view.mine?.score ?? 0;
  const theirs = view.theirs?.score ?? 0;
  if (view.winner === 'tie' || view.winner === undefined) return copy.reveal.tie(formatScore(spec, mine));
  const ahead = view.winner === me;
  if (share(mine, theirs) < WHISKER) {
    const gap = gapWords(spec, mine, theirs);
    return ahead ? copy.reveal.whiskerYou(gap) : copy.reveal.whiskerThem(partner, gap);
  }
  const [a, b] = [formatScore(spec, mine), formatScore(spec, theirs)];
  return ahead ? copy.reveal.you(a, b) : copy.reveal.them(partner, b, a);
}

export function driftLine(view: ChallengeView, partner: string): string {
  if (view.closeReason === 'withdrawn') return copy.drift.withdrawn;
  if (view.closeReason === 'version') return copy.drift.version;
  const spec = getVariant(view.gameId, view.variantId).score;
  if (view.theirs) return copy.drift.one(partner, formatScore(spec, view.theirs.score));
  if (view.mine) return copy.drift.mine(formatScore(spec, view.mine.score));
  return copy.drift.nobody;
}

/** What the results screen and the notice card say about a challenge that is still open. */
export function openLine(view: ChallengeView, partner: string): string {
  const spec = getVariant(view.gameId, view.variantId).score;
  if (view.style === 'blind') {
    if (view.mine) return view.theirsIn ? copy.sealed.both : copy.sealed.waiting(partner);
    return view.theirsIn ? copy.sealed.theirsIn(partner) : copy.sheet.blindBody;
  }
  if (view.role === 'setter') return view.mine ? copy.chase.beingChased(partner, formatScore(spec, view.mine.score)) : copy.sheet.chaseBody(partner);
  if (!view.theirs) return copy.chase.setting(partner);
  const pace = formatScore(spec, view.theirs.score);
  if (view.mine && compareScores(spec, view.mine.score, view.theirs.score) === 0) {
    return copy.chase.level(partner, pace, view.attemptsLeft, spec.better === 'lower');
  }
  const gap = view.mine ? gapWords(spec, view.theirs.score, view.mine.score) : null;
  return copy.chase.banner(partner, pace, view.attemptsLeft, gap);
}

export function dailyLine(view: DailyView, partner: string | undefined): string {
  if (view.revealed && view.mine && view.theirs) return view.split ? copy.daily.split : view.mixedRules ? copy.daily.mixed : copy.daily.pair(view.pairScore ?? 0);
  if (view.closed) {
    if (view.mine) return copy.daily.soloClose(ordinalDay(view.raftDay));
    if (view.theirs && partner) return copy.daily.theirSolo(partner, ordinalDay(view.raftDay));
    return copy.daily.past(ordinalDay(view.raftDay));
  }
  if (view.mine) return partner ? copy.daily.sealed(partner) : copy.daily.sealedSolo;
  if (view.theirsIn && partner) return copy.daily.theirs(partner);
  return copy.daily.open;
}

