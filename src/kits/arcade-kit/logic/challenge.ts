// Challenges (spec 4.3): the view each phone derives, attempts, and the one function that decides what the settle
// sweep should do. Pure: no SDK, no clock, no randomness.
import { compareScores, isBetter } from './scores';
import type { PairView } from './sealed';
import type {
  ArcadeGameId, ChallengeEntry, ChallengeStatus, ChallengeStyle, ChallengeView, CloseReason, ComfortLevel, MemberId,
  ScoreSpec, Seed,
} from '../types';

export const CHALLENGE_LIFETIME_MS = 259_200_000;
export const NOTE_MAX = 80;
export const MAX_OPEN_PER_GAME = 3;
export const MAX_OPEN_TOTAL = 12;
export const CHASE_TRIES = 3;

export interface Payout { shellsEach: number; pearls: number; xp: number; }

export const CHALLENGE_SHELLS = 5;
export const CHALLENGE_XP = 6;
/** What a duel pays: the same for both, and the day's Pearl on the first one of the day. */
export const duelPayout = (pearl: boolean): Payout => ({ shellsEach: CHALLENGE_SHELLS, pearls: pearl ? 1 : 0, xp: CHALLENGE_XP });

/** `arcade-kit.challenges/<id>` */
export interface ChallengeDoc {
  gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  style: ChallengeStyle; note?: string; expiresAt: number;
  status: ChallengeStatus; closeReason?: CloseReason; closedAt?: number;
  winner?: MemberId | 'tie'; scores?: Record<MemberId, number>;
  /** The settling phone's day: it names the Pearl of the day, whichever phone pays it and when. */
  payDay?: string;
  /** Whether that Pearl belongs to this duel, when the reveal itself could settle it. */
  pearl?: boolean;
  /** Written once everything has been paid. */
  payout?: Payout;
  seen?: Record<MemberId, true>;
}

/** `arcade-kit.entries/<challengeId>.<memberId>` (chase only) */
export interface ChaseEntryDoc {
  challengeId: string; memberId?: MemberId;
  score: number; durationMs: number; comfort: ComfortLevel; at: number;
  tries: number; called?: true;
}

export interface ChallengeHeader { id: string; createdBy: MemberId; data: ChallengeDoc; }

/** Both sides' entries as this phone can read them, whatever the style. */
export interface ChallengeEntries {
  mine?: ChallengeEntry;
  theirs?: ChallengeEntry;
  theirsIn: boolean;
  /** Blind only: I have a sealed document, a value or a void. */
  mineIn: boolean;
  /** Blind only: both sides are readable. */
  open: boolean;
  myTries: number;
  theirTries: number;
  myCalled: boolean;
  theirCalled: boolean;
}

export const NO_ENTRIES: ChallengeEntries = {
  theirsIn: false, mineIn: false, open: false, myTries: 0, theirTries: 0, myCalled: false, theirCalled: false,
};

export function blindEntries(pair: PairView<ChallengeEntry>): ChallengeEntries {
  return {
    ...NO_ENTRIES,
    mine: pair.mine, theirs: pair.theirs, theirsIn: pair.theirsIn && !pair.theirsVoid,
    mineIn: pair.mineIn, open: pair.open,
    myTries: pair.mine ? 1 : 0, theirTries: pair.theirsIn && !pair.theirsVoid ? 1 : 0,
  };
}

const entryOf = (d: ChaseEntryDoc | undefined): ChallengeEntry | undefined =>
  d && typeof d.score === 'number' ? { score: d.score, durationMs: d.durationMs, comfort: d.comfort, at: d.at } : undefined;

export function chaseEntries(mine: ChaseEntryDoc | undefined, theirs: ChaseEntryDoc | undefined): ChallengeEntries {
  const my = entryOf(mine);
  const their = entryOf(theirs);
  return {
    mine: my, theirs: their, theirsIn: !!their, mineIn: !!my, open: !!my && !!their,
    myTries: mine?.tries ?? 0, theirTries: theirs?.tries ?? 0,
    myCalled: mine?.called === true, theirCalled: theirs?.called === true,
  };
}

export function roleOf(header: ChallengeHeader, me: MemberId): 'setter' | 'answerer' {
  return header.createdBy === me ? 'setter' : 'answerer';
}

export function attemptsLeft(header: ChallengeHeader, entries: ChallengeEntries, me: MemberId): number {
  if (header.data.status !== 'open') return 0;
  if (header.data.style === 'chase' && roleOf(header, me) === 'answerer') {
    if (entries.myCalled) return 0;
    return Math.max(0, CHASE_TRIES - entries.myTries);
  }
  return entries.mine || entries.mineIn ? 0 : 1;
}

/** After the entries are pruned the header's own copy of the scores keeps an old reveal readable. */
function fromScores(header: ChallengeHeader, memberId: MemberId | undefined): ChallengeEntry | undefined {
  const score = memberId === undefined ? undefined : header.data.scores?.[memberId];
  return typeof score === 'number' ? { score, durationMs: 0, comfort: 'rolling', at: header.data.closedAt ?? 0 } : undefined;
}

export function challengeView(header: ChallengeHeader, entries: ChallengeEntries, me: MemberId): ChallengeView {
  const d = header.data;
  const role = roleOf(header, me);
  const closed = d.status !== 'open';
  const otherId = Object.keys(d.scores ?? {}).find((id) => id !== me);
  const left = attemptsLeft(header, entries, me);
  const chasing = d.style === 'chase' && role === 'answerer';
  const theirsVisible = closed || (chasing && !!entries.theirs);
  return {
    id: header.id, gameId: d.gameId, variantId: d.variantId, seed: d.seed, rulesVersion: d.rulesVersion,
    style: d.style, status: d.status, closeReason: d.closeReason,
    createdBy: header.createdBy, createdAt: d.expiresAt - CHALLENGE_LIFETIME_MS, expiresAt: d.expiresAt,
    note: d.note,
    role,
    mine: entries.mine ?? (closed ? fromScores(header, me) : undefined),
    theirs: theirsVisible ? (entries.theirs ?? (closed ? fromScores(header, otherId) : undefined)) : undefined,
    theirsIn: entries.theirsIn || (closed && !!fromScores(header, otherId)),
    winner: d.status === 'revealed' ? d.winner : undefined,
    attemptsLeft: left,
    canPlay: !closed && left > 0 && (!chasing || !!entries.theirs),
    seen: d.seen?.[me] === true,
    payout: d.payout ?? (d.status === 'revealed' && d.pearl !== undefined ? duelPayout(d.pearl) : undefined),
  };
}

export type ChallengeAction =
  | { type: 'void' }
  | { type: 'reveal'; winner: MemberId | 'tie'; scores: Record<MemberId, number> }
  | { type: 'drift'; reason: CloseReason };

export interface SettleContext {
  me: MemberId;
  /** Absent before the second partner has joined. */
  partner?: MemberId;
  now: number;
  score: ScoreSpec;
  /** The running feature's rules version, when the caller knows it (launch and submitRun do). */
  localRulesVersion?: number;
}

function reveal(entries: ChallengeEntries, ctx: SettleContext): ChallengeAction[] {
  const { mine, theirs } = entries;
  if (!mine || !theirs || !ctx.partner) return [];
  const order = compareScores(ctx.score, mine.score, theirs.score);
  return [{
    type: 'reveal',
    winner: order === 0 ? 'tie' : order === 1 ? ctx.me : ctx.partner,
    scores: { [ctx.me]: mine.score, [ctx.partner]: theirs.score },
  }];
}

/** What the sweep should do about one challenge right now, in the order of spec 4.3.5. */
export function nextChallengeActions(
  header: ChallengeHeader, entries: ChallengeEntries, ctx: SettleContext,
): ChallengeAction[] {
  const d = header.data;
  if (d.status !== 'open') return d.style === 'blind' && !entries.mineIn ? [{ type: 'void' }] : [];

  const bothPlayed = !!entries.mine && !!entries.theirs;
  if (d.style === 'blind') {
    if (entries.open && bothPlayed) return reveal(entries, ctx);
  } else if (bothPlayed) {
    const iSet = roleOf(header, ctx.me) === 'setter';
    const pace = iSet ? entries.mine! : entries.theirs!;
    const best = iSet ? entries.theirs! : entries.mine!;
    const tries = iSet ? entries.theirTries : entries.myTries;
    const called = iSet ? entries.theirCalled : entries.myCalled;
    if (isBetter(ctx.score, best.score, pace.score) || tries >= CHASE_TRIES || called) return reveal(entries, ctx);
  }

  if (ctx.localRulesVersion !== undefined && ctx.localRulesVersion > d.rulesVersion) {
    return [{ type: 'drift', reason: 'version' }];
  }
  if (ctx.now >= d.expiresAt) {
    if (d.style === 'chase' && bothPlayed) return reveal(entries, ctx);
    // Both sealed dips exist but the server has not opened them to this phone yet: the reveal is a moment away.
    if (d.style === 'blind' && entries.mine && entries.theirsIn && !entries.open) return [];
    return [{ type: 'drift', reason: 'expired' }];
  }
  return [];
}

/** Setter only, and only while the partner has no entry. */
export function mayWithdraw(header: ChallengeHeader, entries: ChallengeEntries, me: MemberId): boolean {
  return header.data.status === 'open' && roleOf(header, me) === 'setter' && !entries.theirsIn;
}

/** Chase answerer with at least one dip on an open challenge. */
export function mayCall(header: ChallengeHeader, entries: ChallengeEntries, me: MemberId): boolean {
  return header.data.status === 'open' && header.data.style === 'chase'
    && roleOf(header, me) === 'answerer' && entries.myTries >= 1 && !!entries.theirs;
}

/** False when this member already has 3 open challenges in the game or 12 in total. */
export function hasRoomFor(headers: readonly ChallengeHeader[], me: MemberId, gameId: ArcadeGameId): boolean {
  let total = 0;
  let here = 0;
  for (const h of headers) {
    if (h.createdBy !== me || h.data.status !== 'open') continue;
    total += 1;
    if (h.data.gameId === gameId) here += 1;
  }
  return here < MAX_OPEN_PER_GAME && total < MAX_OPEN_TOTAL;
}

/** Trimmed, single-spaced, at most 80 characters; undefined when empty. */
export function cleanNote(note: string | undefined): string | undefined {
  const text = [...(note ?? '').replace(/\s+/g, ' ').trim()].slice(0, NOTE_MAX).join('').trim();
  return text || undefined;
}

const rank = (v: ChallengeView): number => (v.status !== 'open' ? 0 : v.canPlay ? 1 : 2);

/** Open ones plus closed ones I have not watched: unopened first, then my move, then the rest; newest first. */
export function openChallenges(views: readonly ChallengeView[]): ChallengeView[] {
  return views
    .filter((v) => v.status === 'open' || !v.seen)
    .sort((a, b) => rank(a) - rank(b) || b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
}
