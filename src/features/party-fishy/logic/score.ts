// Points, verdicts and what a round adds up to (spec 4.4, 4.10). Everything shared is stored by seat, so both phones
// work out the same bytes.
import { barnacle } from '@/kits/party-play-kit';
import type { RewardTier } from '@/kits/party-play-kit';
import { FACTS_PER_ROUND, PTS_FOOL, PTS_TEAM, PTS_TRUTH } from '../config';
import { sameText } from './fake';
import type { FactRow, FactSnap, FactsAnswer, FactsSummary, MemberId, OptionId } from './types';

export interface Entry { step: number; answer: FactsAnswer | null }

/** The fake or pick stored at a step; undefined = nothing sealed there. */
function answerAt(entries: readonly Entry[], step: number): FactsAnswer | null | undefined {
  return entries.find((e) => e.step === step)?.answer;
}
export function fakeAt(entries: readonly Entry[], f: number): string | null {
  const a = answerAt(entries, f);
  return a && 'fake' in a ? a.fake : null;
}
export function pickAt(entries: readonly Entry[], f: number, n: number): OptionId | null {
  const a = answerAt(entries, n + f);
  return a && 'pick' in a ? a.pick : null;
}

const isHouse = (pick: OptionId | null): boolean => pick !== null && pick.startsWith('D');
const bit = (on: boolean): number => (on ? 1 : 0);

/** Points of both seats for two picks (the table in spec 4.4). */
export function pointsFor(x: OptionId, y: OptionId): [number, number] {
  const team = PTS_TEAM * bit(x === 'T' && y === 'T');
  return [
    PTS_TRUTH * bit(x === 'T') + PTS_FOOL * bit(y === 'P') + team,
    PTS_TRUTH * bit(y === 'T') + PTS_FOOL * bit(x === 'P') + team,
  ];
}

export function scoreFacts(facts: readonly Pick<FactSnap, 'id'>[], seats: [MemberId, MemberId], xEntries: readonly Entry[],
  yEntries: readonly Entry[], resting: readonly number[] = []): FactsSummary {
  const n = facts.length;
  const out: FactsSummary = {
    v: 1, kind: 'facts', seats: [...seats], played: 0, pts: [0, 0], truths: [0, 0], landed: [0, 0], house: [0, 0],
    together: 0, winner: 'draw', rows: [],
  };
  facts.forEach((fact, f) => {
    const [xFake, yFake] = [fakeAt(xEntries, f), fakeAt(yEntries, f)];
    const [xPick, yPick] = [pickAt(xEntries, f, n), pickAt(yEntries, f, n)];
    const row: FactRow = {
      f, id: fact.id, counted: false, twin: sameText(xFake, yFake), xFake, yFake, xPick, yPick, xPts: 0, yPts: 0,
    };
    out.rows.push(row);
    if (xPick === null || yPick === null || resting.includes(f)) return;
    row.counted = true;
    [row.xPts, row.yPts] = pointsFor(xPick, yPick);
    out.played += 1;
    out.pts[0] += row.xPts;
    out.pts[1] += row.yPts;
    out.truths[0] += bit(xPick === 'T');
    out.truths[1] += bit(yPick === 'T');
    out.landed[0] += bit(yPick === 'P');
    out.landed[1] += bit(xPick === 'P');
    out.house[0] += bit(isHouse(xPick));
    out.house[1] += bit(isHouse(yPick));
    out.together += bit(xPick === 'T' && yPick === 'T');
  });
  out.winner = out.pts[0] > out.pts[1] ? 0 : out.pts[1] > out.pts[0] ? 1 : 'draw';
  return out;
}

export interface FactVerdict { verdict: 'twin' | 'split' | 'discovery' | 'none'; caption: string }

/** What the reveal says on my phone. */
export function verdictFor(mine: OptionId, theirs: OptionId, partner: string): FactVerdict {
  if (mine === 'P') return { verdict: 'discovery', caption: `Hook, line and sinker. That one was ${partner}'s.` };
  if (mine === 'T') {
    if (theirs === 'T') return { verdict: 'twin', caption: 'Both of you found it. One extra point each.' };
    return { verdict: 'split', caption: theirs === 'P' ? `You found it, and ${partner} swallowed your fake.` : `You found it. Barnacle caught ${partner}.` };
  }
  if (theirs === 'T') return { verdict: 'split', caption: `${partner} found it. Barnacle caught you.` };
  if (theirs === 'P') return { verdict: 'split', caption: `${partner} swallowed your fake. Barnacle caught you.` };
  return { verdict: 'none', caption: 'Barnacle caught you both. Barnacle is unbearable about it.' };
}

/** "truth 2 · together 1", or nothing when no points moved. */
export function breakdown(mine: OptionId, theirs: OptionId): string {
  return [
    mine === 'T' ? `truth ${PTS_TRUTH}` : '',
    theirs === 'P' ? `fake landed ${PTS_FOOL}` : '',
    mine === 'T' && theirs === 'T' ? `together ${PTS_TEAM}` : '',
  ].filter(Boolean).join(' · ');
}

export function tierFor(played: number): RewardTier {
  return played >= 3 ? 'standard' : played >= 1 ? 'quick' : 'none';
}

/** Both when both picked something, else those who did. */
export function playersOf(s: FactsSummary): MemberId[] {
  return s.seats.filter((_, i) => s.rows.some((r) => (i === 0 ? r.xPick : r.yPick) !== null));
}

export function summaryTitle(s: FactsSummary): string {
  if (s.played === 0) return 'All skipped. Plenty more in the sea.';
  if (s.together === 0) return "Barnacle's decoys had a good night.";
  return s.together === 1 ? 'You found one truth together.' : `You found ${s.together} truths together.`;
}

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** `names` by seat, `seat` = mine. */
export function summaryLines(s: FactsSummary, names: [string, string], seat: 0 | 1): string[] {
  if (s.played === 0) return [];
  const other = seat === 0 ? 1 : 0;
  const landed = [seat, other].filter((i) => s.landed[i] > 0).map((i) => `${names[i]}'s fakes landed ${times(s.landed[i])}`);
  const house = s.house[0] + s.house[1];
  return [
    `${names[seat]}: ${s.pts[seat]} ${s.pts[seat] === 1 ? 'point' : 'points'} · ${names[other]}: ${s.pts[other]} ${s.pts[other] === 1 ? 'point' : 'points'}`,
    s.winner === 'draw' ? 'Dead heat.' : `This round goes to ${names[s.winner]}.`,
    ...(landed.length ? [`${landed.join(', ')}.`] : []),
    ...(house > 0 ? [`Barnacle's decoys caught you ${times(house)} between you.`] : []),
  ];
}

export function handoffLine(s: FactsSummary): string {
  if (s.played === 0) return 'Let every fishy fact swim by';
  return `Found ${s.together} of ${s.played} truths together in Fishy Facts`;
}

export function feedText(s: FactsSummary): string | null {
  return s.played === FACTS_PER_ROUND && s.together === FACTS_PER_ROUND ? 'found all five truths together in Fishy Facts' : null;
}

// ---- Barnacle's Catch ---------------------------------------------------------------------------------------------

export function barnaclePick(runId: string, i: number, difficulty: 1 | 2 | 3): OptionId {
  return barnacle.knows(`${runId}:${i}`, difficulty) ? 'T' : barnacle.pick<OptionId>(`${runId}:${i}:d`, ['D0', 'D1', 'D2']);
}

export interface SoloScore { me: number; barnacle: number; answered: number; winner: 'me' | 'house' | 'draw' }

/** One point per truth. A fact I skipped counts for neither of us. */
export function scoreSolo(runId: string, facts: readonly Pick<FactSnap, 'difficulty'>[], picks: readonly (OptionId | null)[]): SoloScore {
  const s: SoloScore = { me: 0, barnacle: 0, answered: 0, winner: 'draw' };
  facts.forEach((fact, i) => {
    const mine = picks[i] ?? null;
    if (mine === null) return;
    s.answered += 1;
    if (mine === 'T') s.me += 1;
    if (barnaclePick(runId, i, fact.difficulty) === 'T') s.barnacle += 1;
  });
  s.winner = s.me > s.barnacle ? 'me' : s.barnacle > s.me ? 'house' : 'draw';
  return s;
}
