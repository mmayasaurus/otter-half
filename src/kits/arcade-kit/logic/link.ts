// The durable half of the live versus link (spec 4.10): every transition of the link document as a pure function of
// the document, so both phones can race through db.update and the loser of a race simply re-reads. Pure.
import { compareScores } from './scores';
import { seedFrom } from './seeds';
import type { LinkStatus, MemberId, ScoreSpec, Seed, VersusLink } from '../types';

export const READY_FRESH_MS = 90_000;
export const HEARD_FRESH_MS = 6_000;
export const LOBBY_STALE_MS = 12 * 3_600_000;
export const START_LEAD_MS = 3_500;
export const NEXT_ROUND_LEAD_MS = 5_000;
export const VIEW_THROTTLE_MS = 333;
export const HEARTBEAT_MS = 2_000;
export const GRACE_MS = 45_000;

export type BestOf = 1 | 3 | 5;
export interface LinkResult { score: number; survived: boolean; at: number; }
export interface LinkRound { winner: MemberId | 'tie' | null; void?: true; scores?: Record<MemberId, number>; }

/** How a series ended, kept while the next one runs: the partner's phone may not have seen it yet. */
export interface SeriesEnd { epoch: string; winner: MemberId | 'tie'; at: number; }

/** `arcade-kit.links/<gameId>.<variantId>` */
export interface LinkDoc {
  v: 1; epoch: string; bestOf: BestOf; phase: 'lobby' | 'round' | 'ended';
  ready: Record<MemberId, number>; versions: Record<MemberId, number>;
  round: number; seed: Seed; startAt: number;
  results: Record<MemberId, LinkResult>;
  rounds: LinkRound[];
  winner?: MemberId | 'tie'; savedAt?: number;
  last?: SeriesEnd;
  /** Last write, on the shared clock: decides when an old lobby is stale. */
  touchedAt: number;
}

export function freshLink(bestOf: BestOf, now: number): LinkDoc {
  return {
    v: 1, epoch: '', bestOf, phase: 'lobby', ready: {}, versions: {}, round: 0, seed: 0, startAt: 0,
    results: {}, rounds: [], touchedAt: now,
  };
}

/** The latest end a document knows about: this series, or the one before it once a new one has been asked for. */
export function seriesEnd(doc: LinkDoc | undefined): SeriesEnd | undefined {
  if (doc?.phase === 'ended' && doc.winner) return { epoch: doc.epoch, winner: doc.winner, at: doc.touchedAt };
  return doc?.last;
}

const realRounds = (doc: LinkDoc): LinkRound[] => doc.rounds.filter((r) => !r.void && r.winner !== null);

/** A series that stopped half-way can be picked up for 12 hours. */
export function canPickUp(doc: LinkDoc | undefined, now: number): boolean {
  return !!doc && doc.phase === 'lobby' && realRounds(doc).length > 0 && now - doc.touchedAt <= LOBBY_STALE_MS;
}

export function setReady(
  doc: LinkDoc | undefined, me: MemberId, now: number, version: number, bestOf: BestOf, fresh = false,
): LinkDoc {
  let base = doc;
  if (!base || base.phase === 'ended' || fresh || base.bestOf !== bestOf || now - base.touchedAt > LOBBY_STALE_MS) {
    // A partner who already tapped ready for this very lobby keeps their mark when the series starts over.
    const ready = base && base.phase === 'lobby' && now - base.touchedAt <= LOBBY_STALE_MS ? base.ready : {};
    const versions = base?.versions ?? {};
    const last = seriesEnd(base);
    base = { ...freshLink(bestOf, now), ready, versions, ...(last ? { last } : {}) };
  }
  if (base.phase !== 'lobby') return base;
  return {
    ...base,
    ready: { ...base.ready, [me]: now },
    versions: { ...base.versions, [me]: version },
    touchedAt: now,
  };
}

export function setUnready(doc: LinkDoc, me: MemberId, now: number): LinkDoc {
  if (doc.phase !== 'lobby' || !doc.ready[me]) return doc;
  return { ...doc, ready: { ...doc.ready, [me]: 0 }, touchedAt: now };
}

const isReady = (doc: LinkDoc, id: MemberId, now: number): boolean => {
  const at = doc.ready[id] ?? 0;
  return at > 0 && now - at < READY_FRESH_MS;
};

export function versionsDiffer(doc: LinkDoc | undefined, a: MemberId, b: MemberId | undefined): boolean {
  if (!doc || !b) return false;
  const va = doc.versions[a];
  const vb = doc.versions[b];
  return va !== undefined && vb !== undefined && va !== vb;
}

export function canStart(doc: LinkDoc | undefined, a: MemberId, b: MemberId, now: number, heard: boolean): boolean {
  return !!doc && doc.phase === 'lobby' && heard && isReady(doc, a, now) && isReady(doc, b, now) && !versionsDiffer(doc, a, b);
}

export function startRound(doc: LinkDoc, epochIfNew: string, startAt: number, now: number): LinkDoc {
  const epoch = doc.epoch || epochIfNew;
  const { savedAt: _saved, winner: _winner, ...rest } = doc;
  return { ...rest, epoch, phase: 'round', seed: seedFrom('vs', epoch, doc.round), startAt, results: {}, ready: {}, touchedAt: now };
}

export const winsNeeded = (bestOf: BestOf): number => (bestOf + 1) / 2;

export function roundWinner(
  spec: ScoreSpec, a: MemberId, ra: Pick<LinkResult, 'score' | 'survived'>, b: MemberId, rb: Pick<LinkResult, 'score' | 'survived'>,
): MemberId | 'tie' {
  if (ra.survived !== rb.survived) return ra.survived ? a : b;
  const order = compareScores(spec, ra.score, rb.score);
  return order === 0 ? 'tie' : order === 1 ? a : b;
}

/** Undefined while the series goes on. */
export function seriesWinner(rounds: readonly LinkRound[], bestOf: BestOf, a: MemberId, b: MemberId): MemberId | 'tie' | undefined {
  const real = rounds.filter((r) => !r.void && r.winner !== null);
  const wa = real.filter((r) => r.winner === a).length;
  const wb = real.filter((r) => r.winner === b).length;
  const need = winsNeeded(bestOf);
  if (wa >= need) return a;
  if (wb >= need) return b;
  if (real.length < bestOf) return undefined;
  return wa === wb ? 'tie' : wa > wb ? a : b;
}

/** My result for the current round; when it is the second one the same write resolves the round. */
export function finishRound(
  doc: LinkDoc, round: number, me: MemberId, partner: MemberId, mine: { score: number; survived: boolean },
  spec: ScoreSpec, now: number, nextStartAt: number,
): LinkDoc {
  if (doc.phase !== 'round' || doc.round !== round || doc.results[me]) return doc;
  const results = { ...doc.results, [me]: { score: mine.score, survived: mine.survived, at: now } };
  const theirs = results[partner];
  if (!theirs) return { ...doc, results, touchedAt: now };
  const winner = roundWinner(spec, me, results[me]!, partner, theirs);
  const rounds: LinkRound[] = [...doc.rounds, { winner, scores: { [me]: mine.score, [partner]: theirs.score } }];
  const series = seriesWinner(rounds, doc.bestOf, me, partner);
  if (series !== undefined) return { ...doc, results, rounds, phase: 'ended', winner: series, ready: {}, touchedAt: now };
  const next = doc.round + 1;
  return { ...doc, rounds, round: next, seed: seedFrom('vs', doc.epoch, next), startAt: nextStartAt, results: {}, touchedAt: now };
}

/** Ends the round without a result. Never a loss: a void round has no winner and moves nothing. */
export function voidRound(doc: LinkDoc, round: number, now: number, save: boolean): LinkDoc {
  if (doc.phase !== 'round' || doc.round !== round) return doc;
  const next: LinkDoc = {
    ...doc, rounds: [...doc.rounds, { winner: null, void: true }], round: doc.round + 1, phase: 'lobby',
    ready: {}, results: {}, touchedAt: now,
  };
  if (save) next.savedAt = now;
  return next;
}

/**
 * My result is in and the partner's never came: a round nobody can finish. It floats free and I am ready for a new one.
 * Anything else about the round leaves the document as it is.
 */
export function leaveRound(
  doc: LinkDoc, round: number, me: MemberId, partner: MemberId, now: number, version: number, bestOf: BestOf,
): LinkDoc {
  if (doc.phase !== 'round' || doc.round !== round || doc.results[partner]) return doc;
  return setReady(voidRound(doc, round, now, false), me, now, version, bestOf);
}

/** Both phones are back in the same round: go again on a shared 3-2-1. Whoever writes first wins. */
export function resumeRound(doc: LinkDoc, round: number, seenStartAt: number, startAt: number, now: number): LinkDoc {
  if (doc.phase !== 'round' || doc.round !== round || doc.startAt !== seenStartAt) return doc;
  return { ...doc, startAt, touchedAt: now };
}

/** What this phone knows on top of the document. */
export interface LinkLocal {
  me: MemberId;
  now: number;
  /** I left (back button, save for later, continue solo finished). */
  left: boolean;
  /** The partner went quiet, left or voided the round I was in. */
  away: boolean;
}

export function linkStatus(doc: LinkDoc | undefined, local: LinkLocal): LinkStatus {
  if (local.left) return 'ended';
  if (local.away) return 'partner-away';
  if (!doc) return 'idle';
  if (doc.phase === 'ended') return 'ended';
  if (doc.phase === 'lobby') return isReady(doc, local.me, local.now) ? 'waiting' : 'idle';
  return local.now < doc.startAt ? 'countdown' : 'playing';
}

export function publicRounds(doc: LinkDoc | undefined): Array<{ winner?: MemberId | 'tie'; void?: boolean }> {
  return (doc?.rounds ?? []).map((r) => (r.void || r.winner === null ? { void: true } : { winner: r.winner }));
}

export function seriesView(
  doc: LinkDoc | undefined, bestOf: BestOf, me: MemberId, partner: MemberId | undefined,
): VersusLink<unknown, unknown>['series'] {
  const rounds = doc?.rounds ?? [];
  return {
    myWins: rounds.filter((r) => r.winner === me).length,
    partnerWins: partner ? rounds.filter((r) => r.winner === partner).length : 0,
    need: winsNeeded(doc?.bestOf ?? bestOf),
    winner: doc?.phase === 'ended' ? doc.winner : undefined,
  };
}
