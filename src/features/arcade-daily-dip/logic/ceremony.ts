// Everything a reveal shows, worked out from the kit's view of the day (spec 4.5, 4.6, 5.3). Pure.
import type { PairBand } from '@/kits/arcade-kit';
import type { DipState } from './dipState';
import { lineSetFor } from './lines';
import type { LineSet } from './lines';
import { bandFromKit, halfGap, halfScore } from './pairScore';
import type { Par, TideBand } from './pairScore';

export interface EntryLike { score: number; at: number; onDay?: boolean }

export interface CeremonyInput {
  mine: EntryLike;
  theirs?: EntryLike;
  better: 'higher' | 'lower';
  /** The variant's par in the catalog; undefined when this build does not know the game or variant. */
  par?: Par;
  /** The kit's pair score with the kit's band. This module never works out a number of its own. */
  rating?: { score: number; band: PairBand };
  mixedRules?: boolean;
  /** The two entries were played in different pools. */
  split?: boolean;
}

export interface Ceremony {
  kind: 'pair' | 'solo';
  halves?: { mine: number; theirs?: number };
  /** The pair's number and its band; absent for solo, mixed, split and unrated days. */
  pair?: number;
  band?: TideBand;
  starfish: { mine: boolean; theirs: boolean };
  lineSet: LineSet;
  /** Both dipped, and at least one result was submitted after its own day had ended. */
  late: boolean;
  split: boolean;
}

/**
 * Entries are pruned after a month; after that the kit only knows the score. A real run always took some time, so a
 * duration of zero marks one of those, and its comfort level is a stand-in that must not be shown.
 */
export const comfortKnown = (entry: { durationMs: number }): boolean => entry.durationMs > 0;

export function ceremonyFor(kind: 'pair' | 'solo', c: CeremonyInput): Ceremony {
  const half = (e: EntryLike): number | undefined => (c.par && !c.split ? halfScore(e.score, c, c.par) : undefined);
  const { mine, theirs } = c;
  const mineHalf = half(mine);
  const split = c.split === true;
  const mixed = split || c.mixedRules === true;
  if (kind === 'pair' && !theirs && c.rating) {
    // An old shared day of which this phone has the pair score but, for now, not the partner's number.
    const known = mixed || mineHalf === undefined ? undefined : c.rating;
    const band = known && bandFromKit(known.band);
    return {
      kind, halves: mineHalf === undefined ? undefined : { mine: mineHalf }, pair: known?.score, band,
      starfish: { mine: false, theirs: false }, lineSet: lineSetFor({ mixed, late: false, iWasLater: false, level: false, band }),
      late: false, split,
    };
  }
  if (kind === 'solo' || !theirs) {
    return {
      kind: 'solo', halves: mineHalf === undefined ? undefined : { mine: mineHalf },
      starfish: { mine: false, theirs: false }, lineSet: 'solo', late: false, split: false,
    };
  }
  const theirHalf = half(theirs);
  const halves = mineHalf === undefined || theirHalf === undefined ? undefined : { mine: mineHalf, theirs: theirHalf };
  const rating = mixed || !halves ? undefined : c.rating;
  const band = rating && bandFromKit(rating.band);
  const late = mine.onDay === false || theirs.onDay === false;
  const level = mine.score === theirs.score;
  const ahead = c.better === 'higher' ? mine.score > theirs.score : mine.score < theirs.score;
  return {
    kind: 'pair', halves, pair: rating?.score, band,
    starfish: mixed ? { mine: false, theirs: false } : { mine: level || ahead, theirs: level || !ahead },
    lineSet: lineSetFor({ mixed, late, iWasLater: mine.at > theirs.at, level, gap: c.par && halfGap(mine.score, theirs.score, c, c.par), band }),
    late, split,
  };
}

/** The line about the day's Pearl and shell under a pair reveal (spec 3.2). The kit pays every day both dipped, late ones too. */
export function rewardCaption(c: Pick<Ceremony, 'late' | 'split'>, isToday: boolean): string {
  const when = isToday ? 'today' : 'that day';
  if (c.split) return `You dipped in different pools ${when}. Still counts.`;
  if (c.late) return 'This one came in on a later tide. The pearl and the shell still count.';
  return `Pearl day: you both dipped ${when}`;
}

/** Which ceremony a state plays, if any. */
export function ceremonyKind(state: DipState): 'pair' | 'solo' | undefined {
  if (state === 'pair-ready' || state === 'pair-seen') return 'pair';
  if (state === 'solo-ready' || state === 'solo-seen') return 'solo';
  return undefined;
}

export type Phase = 'ready' | 'counting' | 'pair' | 'line' | 'rewards' | 'done';

/** Milliseconds from the opening of the clams to each later phase (spec 4.6). */
export function phaseTimes(quick: boolean, hasGauge: boolean): ReadonlyArray<readonly [Exclude<Phase, 'ready' | 'counting'>, number]> {
  if (quick) return [['done', 150]];
  const counted = 500 + 1800 + 300;
  const gauged = counted + (hasGauge ? 1200 + 300 : 0);
  return [
    ...(hasGauge ? [['pair', counted] as const] : []),
    ['line', gauged], ['rewards', gauged + 700], ['done', gauged + 700 + 1700],
  ];
}

const ORDER: readonly Phase[] = ['ready', 'counting', 'pair', 'line', 'rewards', 'done'];
/** Has the ceremony reached `phase`? */
export const reached = (now: Phase, phase: Phase): boolean => ORDER.indexOf(now) >= ORDER.indexOf(phase);
