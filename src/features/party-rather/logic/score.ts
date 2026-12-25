// What the two of you picked, compared. No winner, no percentage, nothing about who was quicker (spec 4.2, 4.3).
import { comparePairs, matchLine, tally } from '@/kits/party-play-kit';
import type { MemberId, RewardTier, Sealed } from '@/kits/party-play-kit';
import { MIN_SPLIT_BOTH } from '../config';
import type {
  DilemmaEntry, DilemmaRow, DilemmaStep, DilemmaSummary, Pick, SplitAnswer, SplitPair, SplitSummary,
} from './types';

// ---- Dilemmas ---------------------------------------------------------------------------------------------

export function rowsOf(steps: number, seat0: readonly DilemmaEntry[], seat1: readonly DilemmaEntry[]): DilemmaRow[] {
  return Array.from({ length: steps }, (_, step) => {
    const x = seat0.find((e) => e.step === step);
    const y = seat1.find((e) => e.step === step);
    const row: DilemmaRow = { x: x?.answer ?? null, y: y?.answer ?? null };
    if (row.x !== null && x?.prediction) row.xGuess = x.prediction;
    if (row.y !== null && y?.prediction) row.yGuess = y.prediction;
    if (row.x !== null && x?.note) row.xNote = x.note;
    if (row.y !== null && y?.note) row.yNote = y.note;
    return row;
  });
}

/** A step one partner skipped is no comparison at all: its guesses are void too. */
const isAnswered = (r: DilemmaRow): boolean => r.x !== null && r.y !== null;

export function scoreDilemmas(steps: readonly Pick2[], seats: [MemberId, MemberId], seat0: readonly DilemmaEntry[],
  seat1: readonly DilemmaEntry[]): DilemmaSummary {
  const rows = rowsOf(steps.length, seat0, seat1);
  const both = new Set(rows.flatMap((r, i) => (isAnswered(r) ? [i] : [])));
  const keep = (list: readonly DilemmaEntry[]): DilemmaEntry[] => list.filter((e) => both.has(e.step));
  const pairs = comparePairs<Pick>(keep(seat0), keep(seat1));
  const t = tally(pairs);
  const out: DilemmaSummary = {
    v: 1, kind: 'dilemmas', seats, answered: t.answered, twins: t.same,
    insight: [t.insight.a, t.insight.b], discoveries: t.discoveries, rows,
  };
  let best = -1;
  for (const p of pairs) {
    if (p.same) continue;
    const row = rows[p.step]!;
    const missed = Number(p.aKnewB === false) + Number(p.bKnewA === false);
    const notes = Number(Boolean(row.xNote)) + Number(Boolean(row.yNote));
    const rank = 10 * missed + 2 * notes + steps[p.step]!.depth;
    if (rank > best) { best = rank; out.sharpest = p.step; }
  }
  return out;
}
type Pick2 = { depth: DilemmaStep['depth'] };

/** One row as one partner sees it. */
export interface MyRow { mine: Pick | null; theirs: Pick | null; myGuess?: Pick; theirGuess?: Pick; myNote?: string; theirNote?: string }
export function rowFor(row: DilemmaRow, seat: 0 | 1): MyRow {
  return seat === 0
    ? { mine: row.x, theirs: row.y, myGuess: row.xGuess, theirGuess: row.yGuess, myNote: row.xNote, theirNote: row.yNote }
    : { mine: row.y, theirs: row.x, myGuess: row.yGuess, theirGuess: row.xGuess, myNote: row.yNote, theirNote: row.xNote };
}

export type StepVerdict = 'twin' | 'split' | 'discovery';
export function verdictFor(mine: Pick, theirs: Pick, myGuess: Pick | undefined): { verdict: StepVerdict; caption: string; called: boolean } {
  const called = myGuess === theirs;
  if (mine === theirs) {
    return { verdict: 'twin', called, caption: called ? 'Twin Tide. And you called it.' : 'Twin Tide. New discovery: you agree more than you guessed.' };
  }
  return called ? { verdict: 'split', called, caption: 'You called it.' } : { verdict: 'discovery', called, caption: 'New discovery.' };
}

export function isFullTwin(s: DilemmaSummary): boolean { return s.answered >= 3 && s.twins === s.answered; }

export function summaryTitle(s: DilemmaSummary): string {
  if (s.answered === 0) return 'All skipped. Plenty more in the sea.';
  if (isFullTwin(s)) return `Full Twin Tide: ${s.answered} of ${s.answered}.`;
  return matchLine(s.twins, s.answered);
}

export function summaryLines(s: DilemmaSummary, seat: 0 | 1, partnerName: string): string[] {
  if (s.answered === 0) return [];
  const [mine, theirs] = seat === 0 ? s.insight : [s.insight[1], s.insight[0]];
  return [
    `You called ${mine} of ${partnerName}'s picks.`,
    `${partnerName} called ${theirs} of yours.`,
    `${s.discoveries} new ${s.discoveries === 1 ? 'discovery' : 'discoveries'} between you.`,
  ];
}

// ---- Split Second -----------------------------------------------------------------------------------------

type Side = 'L' | 'R';
const sideAt = (picks: string, i: number): Side | null => {
  const c = picks[i];
  return c === 'L' || c === 'R' ? c : null;
};

function expand(memberId: MemberId, picks: string, n: number): Sealed<Side, Side>[] {
  return Array.from({ length: n }, (_, step) => ({ step, memberId, answer: sideAt(picks, step), sealedAt: 0 }));
}

/** 0 = instant, 1 = the very last moment. Someone who played without a clock tells us nothing: the middle. */
export function hesitation(a: SplitAnswer, i: number): number {
  if (!(a.w > 0)) return 0.5;
  return Math.min(1, Math.max(0, (a.t[i] ?? a.w) / a.w));
}

const TALK_MAX = 3;

export function scoreSplit(pairs: readonly SplitPair[], seats: [MemberId, MemberId], x: SplitAnswer, y: SplitAnswer): SplitSummary {
  const n = pairs.length;
  const results = comparePairs<Side>(expand(seats[0], x.picks, n), expand(seats[1], y.picks, n));
  const t = tally(results);
  const wobble = (i: number): number => hesitation(x, i) + hesitation(y, i);
  const splits = results.filter((r) => r.a !== null && r.b !== null && !r.same)
    .sort((p, q) => wobble(p.step) - wobble(q.step) || p.step - q.step); // least hesitation = biggest surprise
  let talk: number[];
  if (splits.length === 0) {
    const same = results.filter((r) => r.same).sort((p, q) => wobble(q.step) - wobble(p.step) || p.step - q.step);
    talk = same.slice(0, 1).map((r) => r.step);
  } else {
    const fresh: number[] = [];
    const repeats: number[] = [];
    const used = new Set<string>();
    for (const { step } of splits) {
      const pool = pairs[step]!.pool;
      (used.has(pool) ? repeats : fresh).push(step);
      used.add(pool);
    }
    talk = [...fresh.slice(0, TALK_MAX), ...repeats].slice(0, Math.min(TALK_MAX, splits.length));
  }
  return { v: 1, kind: 'split', seats, same: t.same, skipped: n - t.answered, talk, x: x.picks, y: y.picks };
}

export function pickedByBoth(s: Pick3): number { return s.x.length - s.skipped; }
type Pick3 = { x: string; skipped: number };

// ---- Both modes -------------------------------------------------------------------------------------------

export function tierFor(s: DilemmaSummary | SplitSummary): RewardTier {
  if (s.kind === 'split') return pickedByBoth(s) >= MIN_SPLIT_BOTH ? 'quick' : 'none';
  if (s.answered >= 5) return 'standard';
  return s.answered >= 1 ? 'quick' : 'none';
}

/** Worth adding to the shared totals? */
export function counts(s: DilemmaSummary | SplitSummary): boolean { return tierFor(s) !== 'none'; }

export function handoffLine(s: DilemmaSummary | SplitSummary): string {
  return s.kind === 'split'
    ? `In sync on ${s.same} of ${s.x.length} in Split Second`
    : `Matched on ${s.twins} of ${s.answered} in Rather Otter`;
}

/** Whoever really picked something. */
export function playersOf(s: DilemmaSummary | SplitSummary): MemberId[] {
  const picked = s.kind === 'split'
    ? [/[LR]/.test(s.x), /[LR]/.test(s.y)]
    : [s.rows.some((r) => r.x !== null), s.rows.some((r) => r.y !== null)];
  return s.seats.filter((_, i) => picked[i]);
}
