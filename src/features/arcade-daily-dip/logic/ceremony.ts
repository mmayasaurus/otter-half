// Everything a reveal shows, worked out from the kit's view of the day (spec 4.5, 4.6, 5.3). Pure.
import type { DipState } from './dipState';
import { lineSetFor } from './lines';
import type { LineSet } from './lines';
import { bandFromKit, halfScore, pairScore, tideBand } from './pairScore';
import type { ParBand, TideBand } from './pairScore';

export interface EntryLike { score: number; at: number; onDay?: boolean }

export interface CeremonyInput {
  raftDay: string;
  mine: EntryLike;
  theirs?: EntryLike;
  better: 'higher' | 'lower';
  par?: ParBand;
  /** The kit's own pair score and the band it goes with. */
  kitScore?: number;
  kitBand?: string;
  mixedRules?: boolean;
  /** The two entries were played in different pools: their numbers cannot sit side by side. */
  split?: boolean;
  /** The local day label of a timestamp, for entries that do not say whether they were on the day. */
  dayOf: (at: number) => string;
}

export interface Ceremony {
  kind: 'pair' | 'solo';
  halves?: { mine: number; theirs?: number };
  /** The pair's number; absent for solo, mixed, split and unrated days. */
  pair?: number;
  band?: TideBand;
  starfish: { mine: boolean; theirs: boolean };
  lineSet: LineSet;
  pearlDay: boolean;
  late: boolean;
  /** False when the two scores must not be shown as numbers next to each other. */
  comparable: boolean;
}

export function onDay(entry: EntryLike, raftDay: string, dayOf: (at: number) => string): boolean {
  return entry.onDay ?? dayOf(entry.at) === raftDay;
}

export function ceremonyFor(kind: 'pair' | 'solo', c: CeremonyInput): Ceremony {
  const mineHalf = c.par ? halfScore(c.mine.score, c.par) : undefined;
  if (kind === 'solo' || !c.theirs) {
    return {
      kind: 'solo', halves: mineHalf === undefined ? undefined : { mine: mineHalf },
      starfish: { mine: false, theirs: false }, lineSet: 'solo', pearlDay: false, late: false, comparable: true,
    };
  }
  const { mine, theirs } = c;
  const mixed = c.mixedRules === true || c.split === true;
  const theirHalf = c.par ? halfScore(theirs.score, c.par) : undefined;
  const halves = mineHalf === undefined || theirHalf === undefined || c.split
    ? undefined : { mine: mineHalf, theirs: theirHalf };
  const pair = mixed ? undefined : c.kitScore ?? (halves ? pairScore(halves.mine, halves.theirs) : undefined);
  // The kit's number comes with the kit's band, so the reveal and its feed card use the same word.
  const band = pair === undefined ? undefined
    : (c.kitScore !== undefined && c.kitBand ? bandFromKit(c.kitBand) : undefined) ?? tideBand(pair);
  const mineOnDay = onDay(mine, c.raftDay, c.dayOf);
  const theirsOnDay = onDay(theirs, c.raftDay, c.dayOf);
  const pearlDay = mineOnDay && theirsOnDay;
  // Whoever dipped after their own day had ended caught up. Clocks only decide when both did.
  const iCaughtUp = mineOnDay === theirsOnDay ? mine.at > theirs.at : !mineOnDay;
  const level = mine.score === theirs.score;
  const ahead = c.better === 'higher' ? mine.score > theirs.score : mine.score < theirs.score;
  return {
    kind: 'pair', halves, pair, band,
    starfish: mixed ? { mine: false, theirs: false } : { mine: level || ahead, theirs: level || !ahead },
    lineSet: lineSetFor({ mixed, rated: pair !== undefined, late: !pearlDay, iCaughtUp, level, halves, band }),
    pearlDay, late: !pearlDay, comparable: c.split !== true,
  };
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
