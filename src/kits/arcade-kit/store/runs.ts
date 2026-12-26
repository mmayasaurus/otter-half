// submitRun (spec 4.2) and the records it keeps. Local-first: every write here is optimistic, and the only thing ever
// waited for is a short, bounded look at what the wallet actually paid.
import { OfflineError, db, now } from '@/core/sdk';
import type { BatchOp } from '@/core/sdk';
import { activity, day, notify, stats } from '@/core/services';
import { getGame, getVariant } from '../catalog';
import { feed, push } from '../copy';
import { ArcadeError } from '../errors';
import { heldBack, holdTarget, shownBest, stillSealed } from '../logic/bests';
import type { BestDoc, PriorBest } from '../logic/bests';
import { asComfort } from '../logic/comfort';
import { formatScore, isBetter, normalizeScore } from '../logic/scores';
import { challengeScope, dailyScope, docKey } from '../logic/sealed';
import type { PairView } from '../logic/sealed';
import { newSeed } from '../logic/seeds';
import type {
  ArcadeGameId, ArcadeMoment, BestEntry, ChallengeEntry, GhostBlob, RewardGrant, RunContext, RunOutcome, RunResult, Seed,
} from '../types';
import { acceptsRun, enterChallenge, readChallenge, readHeader, routineFeedKey } from './challenges';
import { wantsPings } from './comfort';
import type { ComfortDoc } from './comfort';
import { dailyAccepts, dailyCollections, enterDaily, readDaily, readDay } from './daily';
import { clearDraft } from './drafts';
import { bestGhostId, usableGhost, writeBestGhostOp } from './ghosts';
import { C, background, id, json, loadLocal, readData, readDoc, updateIf, who } from './io';
import { noteGame } from './outcomes';
import { QUIET_MAX_MS, holdNews, tellNews } from './quiet';
import { grantMine } from './rewards';
import type { MomentContext } from './rewards';
import { readPair } from './sealed';
import { noteRules, sweepSoon } from './signal';

export interface CoopRecordDoc { value: number; better: 'higher' | 'lower'; at: number; }

export const bestId = (gameId: string, variantId: string, memberId: string): string => `${gameId}.${variantId}.${memberId}`;

/**
 * The partner's best to measure my run against: the one before it while its dip is sealed. Once both sides are in it is
 * the real one, also before I have opened the shells (useBests hides it until then), or a run could be announced to the
 * partner as a raft best that they know it is not.
 */
export function readPartnerBest(gameId: string, variantId: string, partnerId: string): BestEntry | undefined {
  const doc = readData<BestDoc>(C.bests, bestId(gameId, variantId, partnerId));
  const target = holdTarget(doc?.hold ?? '');
  const sealed = !!doc?.hold && stillSealed(target, readPair(doc.hold), {
    today: day.today(), challengeOpen: target?.kind === 'challenge' && readHeader(target.id)?.data.status === 'open',
  });
  return shownBest(doc, partnerId, sealed, now());
}

const TWIN_WINDOW_MS = 2000;
/** How long the results screen may wait for the wallet's answer before the outcome goes out without it. */
const REWARD_WAIT_MS = 1200;

const byRunId = new Map<string, Promise<RunOutcome>>();
const byFacts = new Map<string, { at: number; outcome: Promise<RunOutcome> }>();

/**
 * Record a finished run. Show the results screen first and call this without awaiting it on the render path.
 * Rejects with ArcadeError 'unknown-game' | 'unknown-variant' | 'bad-score' (and, in development builds,
 * 'context-mismatch' when the seed or variant does not belong to the challenge).
 */
export function submitRun(result: RunResult): Promise<RunOutcome> {
  const known = result.runId ? byRunId.get(result.runId) : undefined;
  if (known) return known;
  const facts = JSON.stringify([
    result.gameId, result.variantId, result.seed, result.score, result.durationMs, result.context,
  ]);
  const twin = byFacts.get(facts);
  if (twin && Date.now() - twin.at < TWIN_WINDOW_MS) return twin.outcome;

  const outcome = process(result);
  byFacts.set(facts, { at: Date.now(), outcome });
  if (result.runId) byRunId.set(result.runId, outcome);
  // A rejected run was never recorded: let a corrected call through.
  outcome.catch(() => {
    if (result.runId) byRunId.delete(result.runId);
    byFacts.delete(facts);
  });
  if (byFacts.size > 40) byFacts.delete(byFacts.keys().next().value!);
  return outcome;
}

/** What the partner saw until my new best came along: the old best, or what was already standing in for it. */
function priorFor(mine: BestDoc | undefined, partnerId: string | undefined): PriorBest | null {
  if (typeof mine?.score !== 'number') return null;
  const target = holdTarget(mine.hold ?? '');
  const quiet = !!mine.hold && heldBack(mine.hold, {
    pair: fromTheirSide(mine.hold), reader: partnerId, today: day.today(), now: now(),
    day: target?.kind === 'daily' ? readDay(target.raftDay) : undefined,
    duel: target?.kind === 'challenge' ? readHeader(target.id)?.data : undefined,
  });
  const shown = quiet ? mine.prev : mine;
  return shown ? { score: shown.score, at: shown.at, comfort: shown.comfort } : null;
}

/** My own side is readable to me at once, so "open" here means that both are in. To the partner, "theirs" is my side. */
function fromTheirSide(scope: string): PairView<unknown> {
  const pair = readPair(scope);
  return {
    mine: pair.theirs, theirs: pair.mine, open: pair.open,
    mineIn: pair.theirsIn, mineVoid: pair.theirsVoid, theirsIn: pair.mineIn, theirsVoid: pair.mineVoid,
  };
}

async function process(raw: RunResult): Promise<RunOutcome> {
  const variant = getVariant(raw.gameId, raw.variantId);
  const score = normalizeScore(raw.score);
  if (score === null) throw new ArcadeError('bad-score', `Not a score: ${raw.score}`);
  const { gameId, variantId, context } = raw;
  const { me, partner } = who();
  const spec = variant.score;
  const ghost = variant.ghost ? usableGhost(raw.ghost) : undefined;
  const entry: ChallengeEntry = {
    score, durationMs: Math.max(0, Math.round(raw.durationMs) || 0), comfort: asComfort(raw.comfort), at: now(),
  };
  noteGame(gameId);
  noteRules(gameId, raw.rulesVersion);

  const today = day.today();
  await loadLocal(
    C.bests, C.comfort, C.challenges, C.entries, C.sealed, C.ghosts,
    ...dailyCollections(today),
  );

  // ---- what this run counts as
  let countedAs: RunOutcome['countedAs'] = 'free';
  const header = context.kind === 'challenge' ? readHeader(context.challengeId) : undefined;
  if (context.kind === 'challenge') {
    const verdict = acceptsRun(header, raw);
    if (verdict === 'mismatch') {
      const message = `This run (${variantId}, seed ${raw.seed}) does not belong to challenge ${context.challengeId}`;
      if (import.meta.env?.DEV) throw new ArcadeError('context-mismatch', message);
      console.warn(`[arcade-kit] ${message}; counted as a free run`);
    }
    if (verdict === 'yes') countedAs = 'challenge';
  } else if (context.kind === 'daily' && dailyAccepts(context.raftDay)) countedAs = 'daily';

  // A daily or blind dip: nothing this phone shares may give its score away before the pair opens.
  const seal = countedAs === 'daily' && context.kind === 'daily' ? dailyScope(context.raftDay)
    : countedAs === 'challenge' && header?.data.style === 'blind' ? challengeScope(header.id) : undefined;

  // ---- bests, run counter, ghost
  tellNews(); // whatever the last run still had to tell; its best is about to be replaced
  const myId = bestId(gameId, variantId, me.id);
  const mine = readData<BestDoc>(C.bests, myId);
  const previousBest = typeof mine?.score === 'number' ? mine.score : undefined;
  const theirs = partner ? readPartnerBest(gameId, variantId, partner.id)?.score : undefined;
  const personalBest = isBetter(spec, score, previousBest);
  const raftBest = personalBest && isBetter(spec, score, theirs);
  // The results screen can still turn a free best into a blind duel: until it is left, only this phone knows.
  const fresh = personalBest && !seal && context.kind === 'free' && variant.duel && !!partner;
  const ops: BatchOp[] = [];
  if (personalBest) {
    const best = { score, at: entry.at, comfort: entry.comfort, seed: raw.seed, rulesVersion: raw.rulesVersion };
    const prior = priorFor(mine, partner?.id);
    // null takes a field away: a free best is nobody's secret for long.
    ops.push({
      op: 'merge', coll: C.bests, id: id(myId),
      patch: json({
        ...best, hold: seal ?? null, prev: seal ? prior : null,
        before: seal ? null : prior, until: fresh ? now() + QUIET_MAX_MS : null,
      }),
    });
  }
  ops.push({ op: 'inc', coll: C.bests, id: id(myId), field: 'runs', by: 1 });
  const ghostId = bestGhostId(gameId, variantId, me.id);
  if (ghost && (personalBest || (!seal && !readDoc(C.ghosts, ghostId)))) {
    ops.push(writeBestGhostOp(gameId, variantId, me.id, { ...ghost, score, seed: raw.seed, rulesVersion: raw.rulesVersion }));
  } else if (personalBest && mine?.hold && readDoc(C.ghosts, ghostId)) {
    // The old ghost belongs to a sealed dip and has lost the hold that kept it quiet.
    ops.push({ op: 'del', coll: C.ghosts, id: id(ghostId) });
  }
  await db.batch(ops);
  // Platform statistics are open to both, so a sealed dip counts as a play without its score.
  const count = (open: boolean): void => background('run stats', () => stats.record(gameId, {
    result: 'done', vs: 'solo', mode: variantId, ...(open ? { score } : {}), best: spec.better === 'higher' ? 'high' : 'low',
  }));
  if (!fresh) count(!seal);

  // ---- the context's own entry
  if (countedAs === 'challenge' && header) {
    const own: GhostBlob | undefined = ghost && { ...ghost, score, seed: raw.seed, rulesVersion: raw.rulesVersion };
    await enterChallenge(header, entry, own);
  } else if (countedAs === 'daily' && context.kind === 'daily') {
    await enterDaily(context.raftDay, { ...entry, gameId, variantId, seed: raw.seed, rulesVersion: raw.rulesVersion });
  }

  if (context.kind !== 'free') {
    background('clear run draft', async () => {
      await loadLocal(C.drafts);
      await clearDraft(context);
    });
  }

  // ---- feed and ping
  const beatKey = `ak:beat:${gameId}:${today}`;
  const feedKey = routineFeedKey(gameId);
  let posted = false;
  let pinged = false;
  const announce = (): void => {
    if (seal || !raftBest || !partner || theirs === undefined) return;
    const game = getGame(gameId);
    const shown = formatScore(spec, score);
    background('raft best feed', async () => {
      posted = (await activity.post({
        feature: gameId, icon: game.icon, key: feedKey, text: feed.raftBest(game.title, variant.title.toLowerCase(), shown),
      })) !== null;
    });
    const heldByPartner = previousBest === undefined || !isBetter(spec, previousBest, theirs);
    if (heldByPartner && wantsPings(readData<ComfortDoc>(C.comfort, partner.id))) {
      pinged = true;
      background('passed-best ping', () => notify.partner({
        feature: gameId, kind: 'info', key: beatKey, link: `/f/${gameId}`,
        title: push.passedTitle(me.name, game.title), body: push.passedBody(shown),
      }));
    }
  };
  if (!fresh) announce();
  else {
    holdNews({
      run: { gameId, variantId, seed: raw.seed, score },
      tell: () => {
        background('open a new best', () => db.merge(C.bests, id(myId), { until: null }));
        count(true);
        announce();
      },
      seal: () => count(false),
      undo: () => {
        if (posted) background('take back the feed line', () => activity.remove(feedKey));
        if (pinged) background('take back the ping', () => notify.clear(beatKey));
      },
    });
  }
  sweepSoon(0);

  // ---- my rewards
  const moments: Array<[ArcadeMoment, MomentContext]> = [['run.first-of-day', { gameId }]];
  if (personalBest && previousBest !== undefined) moments.push(['run.personal-best', { gameId }]);
  if (countedAs === 'daily' && context.kind === 'daily') moments.push(['daily.done', { gameId, key: context.raftDay }]);
  const rewards = await collect(moments);

  return {
    personalBest, raftBest, rewards, countedAs,
    ...(previousBest === undefined ? {} : { previousBest }),
    ...(context.kind === 'challenge' ? { challenge: readChallenge(context.challengeId) } : {}),
    ...(context.kind === 'daily' ? { daily: readDaily(context.raftDay) } : {}),
  };
}

/** What each grant really paid; grants without an answer in time still happen, they are just not listed. */
async function collect(moments: ReadonlyArray<[ArcadeMoment, MomentContext]>): Promise<RewardGrant[]> {
  const found = await Promise.all(moments.map(([moment, ctx]) => new Promise<RewardGrant | undefined>((resolve) => {
    const timer = setTimeout(() => resolve(undefined), REWARD_WAIT_MS);
    grantMine(moment, ctx).then(
      ({ grant }) => resolve(grant),
      (error: unknown) => {
        console.warn(`[arcade-kit] could not grant ${moment}`, error);
        resolve(undefined);
      },
    ).finally(() => clearTimeout(timer));
  })));
  return found.filter((g): g is RewardGrant => !!g && (g.shells > 0 || g.pearls > 0 || g.xp > 0));
}

/**
 * What "Dip again" should start: the same challenge while it still has a dip for me (a chase), otherwise a free run on
 * a fresh seed. Read it in `onRetry`; the results screen words its button by the same rule.
 */
export function retryRun(result: Pick<RunResult, 'context' | 'seed'>): { seed: Seed; context: RunContext } {
  const { context } = result;
  if (context.kind === 'challenge') {
    const view = readChallenge(context.challengeId);
    if (view?.canPlay) return { seed: view.seed, context };
  }
  return { seed: newSeed(), context: { kind: 'free' } };
}

// ---------------------------------------------------------------- co-op records

export const coopRecordId = (gameId: string, key: string): string => `${gameId}.${docKey(key)}`;

/** Keep a Raft-wide record ("tallest shared cairn"). Resolves with whether `value` is the new record. */
export async function submitCoopRecord(
  gameId: ArcadeGameId, key: string, value: number, better: 'higher' | 'lower',
): Promise<{ record: boolean }> {
  getGame(gameId);
  if (!Number.isFinite(value)) throw new ArcadeError('bad-score', `Not a record value: ${value}`);
  await loadLocal(C.coopRecords);
  const docId = id(coopRecordId(gameId, key));
  const beats = (cur: CoopRecordDoc | undefined): boolean =>
    typeof cur?.value !== 'number' || (better === 'higher' ? value > cur.value : value < cur.value);
  if (!beats(readData<CoopRecordDoc>(C.coopRecords, docId))) return { record: false };
  const next: CoopRecordDoc = { value, better, at: now() };
  try {
    return { record: await updateIf<CoopRecordDoc>(C.coopRecords, docId, (cur) => (beats(cur) ? next : undefined)) };
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    await db.set(C.coopRecords, docId, json(next));
    return { record: true };
  }
}
