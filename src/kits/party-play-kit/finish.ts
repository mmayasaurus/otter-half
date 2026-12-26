// Finishing: pay once, record once, post once, whatever the two phones do (spec 4.11). The order matters: keyed
// rewards first, then the receipt, then the effects that have no key of their own.
import { useMemo } from 'react';
import { gameTitle } from './catalog-data';
import { COLL, PARTY_STATS_ID, REWARDS } from './config';
import { checkCopy } from './copy-check';
import { assertId, handoffId, keepsakeIdOf } from './ids';
import { onePhone } from './one-phone';
import { getPorts } from './ports';
import type { GrantAnswer, GrantOrder, PlayRecord } from './ports';
import { ensureLoaded, membersOf, runtime } from './runtime';
import type { Runtime } from './runtime';
import { readSession } from './session-docs';
import { allSteps } from './session-logic';
import { saveKeepsakeOn, validateKeepsake } from './shelf';
import { bumpStats, cleanCounters } from './stats-docs';
import { FEED, HANDOFF_FALLBACK, REWARD_REASON } from './strings';
import { PartyError } from './types';
import type {
  DeepLink, Finishable, FinishDoc, FinishInput, FinishResult, HandoffResult, MemberId, ModuleId, Outcome, PartyLaunch,
  PartySession, StatsDoc, StoredSession,
} from './types';

type MemberReceipt = FinishDoc['members'][string];

export function resultOf(doc: FinishDoc, mine: MemberReceipt, launch: PartyLaunch | undefined): FinishResult {
  const pearls = (doc.pearls?.pair ?? 0) + (doc.pearls?.coop ?? 0);
  const out: FinishResult = { shells: mine.shells, pearls, bondXp: mine.bondXp, capped: mine.capped };
  if (launch) out.returnTo = launch.returnTo;
  return out;
}

/** What the platform's own stats should count for me (spec 4.11, step 9). */
export function playRecordOf(outcome: Outcome, me: MemberId, players: number, mode?: string): PlayRecord {
  const rec: PlayRecord = {};
  if (mode !== undefined) rec.mode = mode;
  if (outcome.kind === 'versus') {
    rec.result = outcome.winner === me ? 'win' : outcome.winner === 'draw' ? 'draw' : 'loss';
    rec.vs = players === 2 ? 'partner' : 'ai';
    return rec;
  }
  rec.result = 'done';
  if (outcome.kind === 'coop') rec.score = outcome.stars;
  rec.vs = players === 2 ? 'partner' : 'solo';
  return rec;
}

interface Checked { stats: Record<string, number>; bests: Record<string, number> }

function validate(rt: Runtime, target: Finishable, input: FinishInput<unknown>, session: PartySession | undefined): Checked {
  const { participants: players } = input;
  const members = membersOf(rt);
  if (players.length < 1 || players.length > 2 || new Set(players).size !== players.length || players.some((p) => !members.includes(p))) {
    throw new PartyError('invalid', 'participants');
  }
  if (!Object.prototype.hasOwnProperty.call(REWARDS, input.tier)) throw new PartyError('invalid', 'tier');
  if ((input.summaryLine ?? '').length > 80) throw new PartyError('invalid', 'summaryLine');
  if (input.feed) {
    const { text } = input.feed;
    if (!text.trim() || text.length > 100) throw new PartyError('invalid', 'feed.text');
    const banned = checkCopy(text);
    if (banned.length) throw new PartyError('copy', banned.join(', '));
  }
  const stats = cleanCounters(input.stats, 'stats');
  const bests = cleanCounters(input.bests, 'bests');
  if (input.summary !== undefined && JSON.stringify(input.summary).length > 4000) throw new PartyError('invalid', 'summary');
  if (input.keepsake) {
    validateKeepsake(input.keepsake, members);
    assertId(keepsakeIdOf(target.id), 'target id');
  }
  if (target.launch) assertId(handoffId(target.launch.playlistId, target.launch.stepIndex), 'launch');
  if (session && (session.status === 'archived' || (players.length === 2 && session.revealedSteps.length === 0))) {
    throw new PartyError('not-ready');
  }
  return { stats, bests };
}

const NONE: GrantAnswer = { shells: 0, pearls: 0, xp: 0, duplicate: false, capped: false };

async function settle(rt: Runtime, order: GrantOrder | null): Promise<GrantAnswer> {
  return order ? rt.ports.grant(order) : NONE;
}

/** One member's payout. A duplicate means an earlier attempt was cut short after paying: show what it paid for. */
function receiptFrom(paid: GrantAnswer, asked: { shells: number; xp: number }): MemberReceipt {
  if (paid.duplicate) return { shells: asked.shells, bondXp: asked.xp, capped: false };
  return { shells: paid.shells, bondXp: paid.xp, capped: paid.shells < asked.shells || paid.xp < asked.xp };
}

const inFlight = new Map<string, Promise<FinishResult>>();

export function finishPlayOn(rt: Runtime, target: Finishable, input: FinishInput<unknown>): Promise<FinishResult> {
  const key = `${rt.me}|${target.id}`;
  const going = inFlight.get(key);
  if (going) return going;
  const job = finish(rt, target, input).finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

/** Idempotent per (target.id, member). Works for play-kit sessions and for Match kit or Live kit games alike. */
export async function finishPlay<Sum>(target: Finishable, input: FinishInput<Sum>): Promise<FinishResult> {
  return finishPlayOn(runtime(), target, input as FinishInput<unknown>);
}

async function finish(rt: Runtime, given: Finishable, input: FinishInput<unknown>): Promise<FinishResult> {
  const { ports, me } = rt;
  const { docs } = ports;
  const T = assertId(given.id, 'target id');
  await ensureLoaded(rt, COLL.finishes, COLL.sessions, COLL.stats);
  // A caller that passes only the ids of a stored session still gets its launch and, above all, its quiet flag.
  const stored = onePhone.get(T)?.session ?? readSession(rt, T);
  const target: Finishable = { ...given, launch: given.launch ?? stored?.launch, quiet: Boolean(given.quiet || stored?.quiet) };
  const { moduleId, launch } = target;

  const known = docs.get<FinishDoc>(COLL.finishes, T)?.data;
  const mine = known?.members?.[me];
  if (known && mine) return resultOf(known, mine, launch);

  const shared = onePhone.get(T);
  const session = stored;
  const { stats, bests } = validate(rt, target, input, session);
  const { participants, outcome, tier } = input;
  const pair = participants.length === 2;
  const day = known?.day ?? ports.today();
  const at = known?.at ?? ports.now();

  // Shells and Bond XP for me (or for both, when one phone was passed around), and the day's two shared Pearls.
  const asked = REWARDS[tier];
  const pay = tier === 'none' ? [] : shared ? participants : participants.filter((p) => p === me);
  const reason = REWARD_REASON.finish(gameTitle(moduleId), target.quiet === true);
  const star = outcome.kind === 'coop' && pair && (outcome.stars === 3 || outcome.best === true);
  const [pairPearl, coopPearl, ...paid] = await Promise.all([
    settle(rt, pair && tier !== 'none' ? { feature: moduleId, reason: REWARD_REASON.pair, pearls: 1, key: `party:pair:${day}` } : null),
    settle(rt, star ? { feature: moduleId, reason: REWARD_REASON.coop, pearls: 1, key: `party:coop:${day}` } : null),
    ...pay.map((p) => settle(rt, {
      feature: moduleId, reason, shells: asked.shells, xp: asked.xp, key: `party:${T}:${p}`,
    })),
  ]);

  // The receipt comes before every effect that has no key: a crash may lose a counter, never double one.
  const members: FinishDoc['members'] = { [me]: { shells: 0, bondXp: 0, capped: false } };
  if (shared) for (const p of participants) members[p] = { shells: 0, bondXp: 0, capped: false };
  pay.forEach((p, i) => { members[p] = receiptFrom(paid[i] ?? NONE, asked); });
  const pearls: NonNullable<FinishDoc['pearls']> = {};
  if (pairPearl.pearls > 0) pearls.pair = 1;
  if (coopPearl.pearls > 0) pearls.coop = 1;
  const receipt = await docs.merge<FinishDoc>(COLL.finishes, T, {
    moduleId, day, at, members,
    ...(session ? { session: true } : {}),
    ...(Object.keys(pearls).length ? { pearls } : {}),
  });

  // From here on one failing effect must not take the others down with it: the play is already paid and recorded.
  const effect = async (what: string, run: () => Promise<unknown>): Promise<void> => {
    try {
      await run();
    } catch (err) {
      console.warn(`[party-play-kit] finishing ${moduleId}: ${what} did not go through`, err);
    }
  };
  await effect('platform stats', () => ports.recordPlay(moduleId, { ...playRecordOf(outcome, me, participants.length, input.mode), key: `party:${T}` }));
  await effect('counters', () => bumpStats(rt, moduleId, stats, bests));
  await effect('domain counters', () => bumpStats(rt, PARTY_STATS_ID, { sessions: 1, discoveries: stats.discoveries ?? 0 }));
  if (!target.quiet) await effect('the feed', () => postMoments(rt, target, input, pair));
  if (input.keepsake) {
    const keepsake = input.keepsake;
    await effect('the keepsake', async () => {
      // Saved once is enough: should somebody have taken it off the shelf since, it stays off.
      if (docs.get<FinishDoc>(COLL.finishes, T)?.data?.kept) return;
      await saveKeepsakeOn(rt, keepsake, { id: keepsakeIdOf(T), quiet: target.quiet });
      await docs.merge(COLL.finishes, T, { kept: true });
    });
  }
  if (launch) {
    const result: HandoffResult = { moduleId, summaryLine: input.summaryLine ?? HANDOFF_FALLBACK(gameTitle(moduleId)), outcome, at };
    await effect('the handoff', () => docs.set(COLL.handoffs, handoffId(launch.playlistId, launch.stepIndex), result));
  }
  await effect('the session', () => closeSession(rt, T, at, input.summary));
  return resultOf(receipt.data, members[me]!, launch);
}

async function postMoments(rt: Runtime, target: Finishable, input: FinishInput<unknown>, together: boolean): Promise<void> {
  const { ports } = rt;
  const { moduleId } = target;
  const title = gameTitle(moduleId);
  const { feed, outcome } = input;
  let text = feed?.text;
  if (feed === undefined && input.tier !== 'none' && outcome.kind === 'coop') {
    text = outcome.stars === 3 ? FEED.threeStars(title) : outcome.best ? FEED.newBest(title) : undefined;
  }
  if (text) {
    await ports.post({ feature: moduleId, text, link: feed?.link ?? ports.link(moduleId), together, key: `party:${target.id}:feed` });
  }
  // The feed only remembers its keys for two months, so "for the first time" is also remembered here, for good.
  if (ports.docs.get<StatsDoc>(COLL.stats, PARTY_STATS_ID)?.data?.tried?.[moduleId]) return;
  await ports.docs.merge(COLL.stats, PARTY_STATS_ID, { tried: { [moduleId]: true } });
  if (text?.includes('for the first time')) return; // the game said it itself, in its own words
  await ports.post({ feature: moduleId, text: FEED.firstPlay(title), link: ports.link(moduleId), together, key: `party:first:${moduleId}` });
}

async function closeSession(rt: Runtime, id: string, at: number, summary: unknown): Promise<void> {
  const { docs } = rt.ports;
  const shared = onePhone.get(id);
  if (shared) {
    const all = allSteps(shared.stored.steps.length);
    const both = Object.fromEntries(shared.members.map((m) => [m, all]));
    const done: StoredSession = { ...shared.stored, sealed: both, watched: both, finishedAt: at };
    if (summary !== undefined) done.summary = [summary];
    await docs.set<StoredSession>(COLL.sessions, id, done);
    onePhone.remove(id);
    return;
  }
  const stored = docs.get<StoredSession>(COLL.sessions, id)?.data;
  if (!stored) return;
  const patch: { finishedAt?: number; summary?: [unknown] } = {};
  if (stored.finishedAt === undefined) patch.finishedAt = at;
  if (summary !== undefined && stored.summary === undefined) patch.summary = [summary];
  if (Object.keys(patch).length) await docs.merge(COLL.sessions, id, patch);
}

/** Live view of my receipt; pearls update when the partner's phone earned the shared Pearl first. */
export function useFinishReceipt(targetId: string | null | undefined): FinishResult | undefined {
  const { hooks } = getPorts();
  const { me } = hooks.useIdentity();
  const { doc } = hooks.useDoc<FinishDoc>(COLL.finishes, targetId);
  const { doc: session } = hooks.useDoc<StoredSession>(COLL.sessions, targetId);
  const launch = session?.data?.launch;
  return useMemo(() => {
    const mine = me ? doc?.data?.members?.[me] : undefined;
    return doc && mine ? resultOf(doc.data, mine, launch) : undefined;
  }, [doc, me, launch]);
}

export function leaveTo(returnTo: DeepLink): void {
  getPorts().go(returnTo, { replace: true });
}

/** Counts only. The Deck Kit pays for a finished deck and posts the line itself; doing it here too would pay twice. */
export async function rewardDeckCompleteOn(rt: Runtime, p: { deckId: string; cycle: number }): Promise<void> {
  const { docs } = rt.ports;
  const cycle = String(p.cycle);
  await ensureLoaded(rt, COLL.stats);
  if (docs.get<StatsDoc>(COLL.stats, PARTY_STATS_ID)?.data?.decks?.[p.deckId]?.[cycle]) return;
  await docs.merge(COLL.stats, PARTY_STATS_ID, { decks: { [p.deckId]: { [cycle]: true } } });
  await bumpStats(rt, PARTY_STATS_ID, { decksCompleted: 1 });
}

export async function rewardDeckComplete(p: { moduleId: ModuleId; deckId: string; cycle: number; deckTitle: string }): Promise<void> {
  return rewardDeckCompleteOn(runtime(), p);
}
