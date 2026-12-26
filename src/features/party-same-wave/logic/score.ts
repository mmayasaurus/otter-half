// Bands, stars, summaries and what a finished session is worth (spec 4.3, 4.5, 7.1). Pure.
import type { MemberId, Outcome, RewardTier } from '@/kits/party-play-kit';
import { BANDS, ECHO_SEEDS, ECHO_WORDS, FULL_LINES, STARS_FROM_LINES, STARS_FROM_SEEDS } from '../config';
import { matchSeed } from './echo';
import type { BuoyRow, BuoySummary, Clues, EchoRow, EchoSummary, Marks, Points, Seat, Stars, Summary, WaveLine } from './types';

export type BandId = 'on' | 'wake' | 'ripple' | 'open';
export const BAND_NAMES: Record<BandId, string> = {
  on: 'Right on the buoy', wake: 'In the wake', ripple: 'Caught the ripple', open: 'Open water',
};
const BAND_IDS: readonly BandId[] = ['on', 'wake', 'ripple'];
const FULL_POINTS = BANDS[0].points;
/** No follow-up question when even the widest line was this close. */
const WIDEST_FROM = BANDS[0].max + 1;

export interface LineScore { d: number; points: Points; band: BandId; side: 'on' | 'left' | 'right' }

export function scoreLine(target: number, mark: number): LineScore {
  const d = Math.abs(mark - target);
  const i = BANDS.findIndex((b) => d <= b.max);
  return {
    d, points: i < 0 ? 0 : BANDS[i]!.points, band: i < 0 ? 'open' : BAND_IDS[i]!,
    side: d === 0 ? 'on' : mark < target ? 'left' : 'right',
  };
}

const starsAt = (value: number, thresholds: readonly number[]): Stars => thresholds.filter((t) => value >= t).length as Stars;

export function buoyStars(points: number, scored: number): Stars {
  return scored < 1 ? 0 : starsAt(points, [2 * scored, Math.ceil((8 * scored) / 3), Math.ceil((10 * scored) / 3)]);
}

// Tenths in whole numbers: 0.8 × 5 and 1.4 × 5 are not exact in floating point.
export function echoStars(echoes: number, answered: number): Stars {
  return answered < 1 ? 0 : starsAt(echoes, [Math.ceil((8 * answered) / 10), Math.ceil((14 * answered) / 10), 2 * answered]);
}

/** One line as far as it is known. Without a target it is not scored yet. */
export function rowOf(line: WaveLine, target: number, clue: string | null, mark: number | null): BuoyRow {
  const row: BuoyRow = { giver: line.giver, left: line.left, right: line.right, clue, target, mark };
  if (line.authorId !== undefined) row.authorId = line.authorId;
  if (clue !== null && mark !== null) Object.assign(row, { d: Math.abs(mark - target), points: scoreLine(target, mark).points });
  return row;
}

export const isScored = (r: BuoyRow): r is BuoyRow & { clue: string; mark: number; d: number; points: Points } =>
  r.clue !== null && r.mark !== null && r.d !== undefined;

export function scoreBuoy(lines: readonly WaveLine[], targets: readonly number[], clues: Clues, marks: Marks,
  meta: { seats: [MemberId, MemberId]; pace: 'async' | 'live'; resting?: ReadonlySet<number> }): BuoySummary {
  const rows = lines.map((l, i) => {
    const out = meta.resting?.has(i) === true;
    return rowOf(l, targets[i]!, out ? null : clues[i] ?? null, out ? null : marks[i] ?? null);
  });
  const played = rows.filter(isScored);
  const points = played.reduce((n, r) => n + r.points, 0);
  const top = played.reduce((n, r) => Math.max(n, r.d), 0);
  const summary: BuoySummary = {
    v: 1, kind: 'buoy', seats: meta.seats, pace: meta.pace, rows,
    scored: played.length, points, of: FULL_POINTS * played.length, stars: buoyStars(points, played.length),
    onBuoy: played.filter((r) => r.points === FULL_POINTS).length, openWater: played.filter((r) => r.points === 0).length,
    full: played.length === FULL_LINES,
  };
  if (top >= WIDEST_FROM) summary.widest = rows.findIndex((r) => isScored(r) && r.d === top);
  return summary;
}

export function scoreEcho(words: readonly string[], x: readonly (string[] | null)[], y: readonly (string[] | null)[],
  meta: { seats: [MemberId, MemberId]; resting?: ReadonlySet<number> }): EchoSummary {
  const rows: EchoRow[] = words.map((word, i) => {
    const out = meta.resting?.has(i) === true;
    const mine = out ? null : x[i] ?? null;
    const theirs = out ? null : y[i] ?? null;
    return { word, x: mine, y: theirs, pairs: mine && theirs ? matchSeed(mine, theirs) : [] };
  });
  const both = rows.filter(isAnswered);
  const echoes = both.reduce((n, r) => n + r.pairs.length, 0);
  return {
    v: 1, kind: 'echo', seats: meta.seats, rows, answered: both.length, echoes, of: ECHO_WORDS * both.length,
    stars: echoStars(echoes, both.length), triples: both.filter((r) => r.pairs.length === ECHO_WORDS).length,
    full: both.length === ECHO_SEEDS,
  };
}

export const isAnswered = (r: EchoRow): r is EchoRow & { x: string[]; y: string[] } => r.x !== null && r.y !== null;

/** The seed most worth asking about: the first without an echo, else the first with exactly one (spec 4.5). */
export function followUpSeed(s: EchoSummary): number | undefined {
  for (const n of [0, 1]) {
    const i = s.rows.findIndex((r) => isAnswered(r) && r.pairs.length === n);
    if (i >= 0) return i;
  }
  return undefined;
}

export function loudestSeed(s: EchoSummary): string | undefined {
  const top = Math.max(0, ...s.rows.map((r) => r.pairs.length));
  return top > 0 ? s.rows.find((r) => r.pairs.length === top)?.word : undefined;
}

export const showsStars = (s: Summary): boolean => (s.kind === 'buoy' ? s.scored >= STARS_FROM_LINES : s.answered >= STARS_FROM_SEEDS);
export const valueOf = (s: Summary): number => (s.kind === 'buoy' ? s.points : s.echoes);
/** Lines or seeds that both of you took part in. */
export const playedCount = (s: Summary): number => (s.kind === 'buoy' ? s.scored : s.answered);

export function tierFor(s: Summary, best: boolean): { tier: RewardTier; outcome: Outcome } {
  if (s.full) return { tier: 'standard', outcome: { kind: 'coop', stars: s.stars, best } };
  const n = playedCount(s);
  const tier: RewardTier = n === 0 ? 'none' : s.kind === 'buoy' && n >= STARS_FROM_LINES ? 'standard' : 'quick';
  return { tier, outcome: { kind: 'shared' } };
}

/** Who put in at least one clue, marker or word. */
export function playersOf(s: Summary): MemberId[] {
  const took = (seat: Seat): boolean => (s.kind === 'buoy'
    ? s.rows.some((r) => (r.giver === seat ? r.clue !== null : r.mark !== null))
    : s.rows.some((r) => (seat === 0 ? r.x : r.y) !== null));
  return ([0, 1] as const).filter(took).map((seat) => s.seats[seat]);
}
