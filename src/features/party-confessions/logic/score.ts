// What the two of you tapped, compared (spec 4.3). No winner, no percentage, no per-otter count.
import { comparePairs, matchLine, tally } from '@/kits/party-play-kit';
import type { MemberId, RewardTier, Sealed } from '@/kits/party-play-kit';
import type { Verdict } from '@/kits/party-stage-kit';
import { STANDARD_MIN } from '../config';
import { many } from './text';
import { titleId, titleText } from './titles';
import type {
  Have, NeverRow, NeverSummary, Seats, Summary, WhichOutcome, WhichRow, WhichSummary, Who,
} from './types';
import { normalizeWho } from './who';

type Entry = Sealed<string, string>;
const NONE: ReadonlySet<number> = new Set();

/** Only the steps both of us really answered, and that are still in the deck, can be compared. */
function answeredByBoth(seat0: readonly Entry[], seat1: readonly Entry[], resting: ReadonlySet<number>): Set<number> {
  const y = new Set(seat1.filter((e) => e.answer !== null).map((e) => e.step));
  return new Set(seat0.filter((e) => e.answer !== null && y.has(e.step) && !resting.has(e.step)).map((e) => e.step));
}

// ---- Which Otter? -----------------------------------------------------------------------------------------

export function outcomeOf(x: Who, y: Who, seats: Seats): WhichOutcome {
  if (x === y) return x === 'both' || x === 'neither' ? x : 'one';
  const xOne = x !== 'both' && x !== 'neither';
  const yOne = y !== 'both' && y !== 'neither';
  if (xOne && yOne) return x === seats[0] ? 'claimed' : 'deferred';
  if ((x === 'both' && yOne) || (y === 'both' && xOne)) return 'near';
  return 'apart';
}

export const isContested = (o: WhichOutcome): boolean => o === 'claimed' || o === 'deferred' || o === 'near' || o === 'apart';
const HEAT: Partial<Record<WhichOutcome, number>> = { claimed: 10, deferred: 9, apart: 5, near: 3 };

export function scoreWhich(steps: readonly { cardId: string; text: string; title?: string; depth: number }[], seat0: readonly Entry[],
  seat1: readonly Entry[], seats: Seats, resting: ReadonlySet<number> = NONE): WhichSummary {
  const both = answeredByBoth(seat0, seat1, resting);
  const plain = (list: readonly Entry[], author: MemberId): Sealed<Who>[] => list
    .filter((e) => e.answer !== null && !resting.has(e.step))
    .map((e) => ({ step: e.step, memberId: e.memberId, sealedAt: e.sealedAt, answer: normalizeWho(e.answer!, author, seats) }));
  const [xs, ys] = [plain(seat0, seats[0]), plain(seat1, seats[1])];
  const t = tally(comparePairs<Who>(xs.filter((e) => both.has(e.step)), ys.filter((e) => both.has(e.step))));
  const out: WhichSummary = { v: 1, kind: 'which', seats, answered: t.answered, agreed: t.same, titles: [], contested: [], rows: [] };
  let liveliest = -1;
  steps.forEach((step, i) => {
    const row: WhichRow = { x: xs.find((e) => e.step === i)?.answer ?? null, y: ys.find((e) => e.step === i)?.answer ?? null };
    out.rows.push(row);
    if (row.x === null || row.y === null) return;
    row.out = outcomeOf(row.x, row.y, seats);
    if (row.out === 'one' || row.out === 'both') {
      const holder = row.x as MemberId | 'both';
      out.titles.push({ step: i, holder, id: titleId(step.cardId, holder), text: titleText(step) });
    }
    if (!isContested(row.out)) return;
    out.contested.push(i);
    const rank = HEAT[row.out]! + step.depth;
    if (rank > liveliest) { liveliest = rank; out.liveliest = i; }
  });
  return out;
}

export interface StepVerdict { verdict: Exclude<Verdict, 'none'>; caption: string }

export function whichVerdict(out: WhichOutcome, holder: Who, me: MemberId, partnerName: string): StepVerdict {
  switch (out) {
    case 'one': return { verdict: 'twin', caption: holder === me ? 'Twin Tide. That title is yours.' : `Twin Tide. ${partnerName} takes the title.` };
    case 'both': return { verdict: 'twin', caption: 'Twin Tide. You share this one.' };
    case 'neither': return { verdict: 'twin', caption: 'Twin Tide. Neither of you. The title drifts on.' };
    case 'claimed': return { verdict: 'split', caption: 'You both claimed it.' };
    case 'deferred': return { verdict: 'split', caption: 'You each pointed at the other.' };
    case 'near': return { verdict: 'split', caption: 'Close. One of you said both.' };
    case 'apart': return { verdict: 'split', caption: 'Two different reads.' };
  }
}

// ---- Never Have I Otter -----------------------------------------------------------------------------------

export function scoreNever(count: number, seat0: readonly Entry[], seat1: readonly Entry[], seats: Seats,
  resting: ReadonlySet<number> = NONE): NeverSummary {
  const both = answeredByBoth(seat0, seat1, resting);
  const keep = (list: readonly Entry[]) => list.filter((e) => both.has(e.step)) as Sealed<Have, Have>[];
  const t = tally(comparePairs<Have>(keep(seat0), keep(seat1)));
  const rows = Array.from({ length: count }, (_, i): NeverRow => {
    if (resting.has(i)) return { x: null, y: null };
    const x = seat0.find((e) => e.step === i) as Sealed<Have, Have> | undefined;
    const y = seat1.find((e) => e.step === i) as Sealed<Have, Have> | undefined;
    const row: NeverRow = { x: x?.answer ?? null, y: y?.answer ?? null };
    if (both.has(i)) { // a guess about a card somebody skipped is void
      if (x?.prediction) row.xGuess = x.prediction;
      if (y?.prediction) row.yGuess = y.prediction;
    }
    return row;
  });
  const haves = (seat: 'x' | 'y') => rows.filter((r, i) => both.has(i) && r[seat] === 'have').length;
  return {
    v: 1, kind: 'never', seats, answered: t.answered, same: t.same, insight: [t.insight.a, t.insight.b], discoveries: t.discoveries,
    haveCount: [haves('x'), haves('y')], rows,
  };
}

export function neverVerdict(mine: Have, theirs: Have, myGuess: Have | undefined): StepVerdict {
  const called = myGuess === theirs;
  if (mine !== theirs) return called ? { verdict: 'split', caption: 'You called it.' } : { verdict: 'discovery', caption: 'New discovery.' };
  if (mine === 'have') {
    return { verdict: 'twin', caption: called ? 'Twin Tide. You both have, and you called it.' : 'Twin Tide. New discovery: you both have.' };
  }
  return { verdict: 'twin', caption: called ? 'Twin Tide. Neither of you. Yet.' : 'Twin Tide. New discovery: neither of you has.' };
}

export interface MyNeverRow { mine: Have | null; theirs: Have | null; myGuess?: Have; theirGuess?: Have }
export function neverRowFor(r: NeverRow, seat: 0 | 1): MyNeverRow {
  return seat === 0 ? { mine: r.x, theirs: r.y, myGuess: r.xGuess, theirGuess: r.yGuess } : { mine: r.y, theirs: r.x, myGuess: r.yGuess, theirGuess: r.xGuess };
}

// ---- both decks -------------------------------------------------------------------------------------------

export const matchedOf = (s: Summary): number => (s.kind === 'which' ? s.agreed : s.same);
export const isFullTwin = (s: Summary): boolean => s.answered >= 3 && matchedOf(s) === s.answered;

export function summaryTitle(s: Summary): string {
  if (s.answered === 0) return 'All skipped. Plenty more in the sea.';
  return isFullTwin(s) ? `Full Twin Tide: ${s.answered} of ${s.answered}.` : matchLine(matchedOf(s), s.answered);
}

export function whichLines(s: WhichSummary, fresh: number, stories: number): string[] {
  if (s.answered === 0) return [];
  const held = s.titles.length - fresh;
  return [
    fresh > 0 ? `${many(fresh, 'new title', 'new titles')} for the shelf.` : '',
    held > 0 ? `${many(held, 'title', 'titles')} held again.` : '',
    s.contested.length > 0 ? `${s.contested.length} still up for debate.` : '',
    stories > 0 ? `${stories} on the story list.` : '',
  ].filter(Boolean);
}

export function neverLines(s: NeverSummary, seat: 0 | 1, partnerName: string, stories: number): string[] {
  if (s.answered === 0) return [];
  const [mine, theirs] = seat === 0 ? s.insight : [s.insight[1], s.insight[0]];
  return [
    `You called ${mine} of ${partnerName}'s.`,
    `${partnerName} called ${theirs} of yours.`,
    s.discoveries > 0 ? `${many(s.discoveries, 'new discovery', 'new discoveries')} between you.` : '',
    stories > 0 ? `${many(stories, 'story', 'stories')} on the list.` : '',
  ].filter(Boolean);
}

export function tierFor(s: Summary): RewardTier {
  return s.answered >= STANDARD_MIN ? 'standard' : s.answered > 0 ? 'quick' : 'none';
}

/** One line for the shared feed, or null. Counts only: never a prompt, an answer or a title. */
export function feedFor(s: Summary, freshTitles: number): string | null {
  if (s.kind === 'which') {
    return freshTitles === 0 ? null : freshTitles === 1 ? 'handed out a new title in Which Otter?' : `handed out ${freshTitles} new titles in Which Otter?`;
  }
  const allCalled = s.insight[0] === s.answered && s.insight[1] === s.answered;
  return s.answered >= STANDARD_MIN && allCalled ? 'called every single one in Never Have I Otter' : null;
}

export function handoffLine(s: Summary): string {
  const deck = s.kind === 'which' ? 'Which Otter?' : 'Never Have I Otter';
  return s.answered === 0 ? `Let a whole stack swim by in ${deck}` : `Matched on ${matchedOf(s)} of ${s.answered} in ${deck}`;
}

/** Everyone who answered at least one card, in seat order. */
export function playersOf(s: Summary): MemberId[] {
  return s.seats.filter((_, seat) => s.rows.some((r) => (seat === 0 ? r.x : r.y) !== null));
}
