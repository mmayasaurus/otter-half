// Creating, joining, confirming and declining (spec 4.4 to 4.6). Every step after the one server call is
// idempotent, and finishJoin() can be run again on the next launch to repair a join that was cut short.
import {
  COLL, FIRST_SEAL, JOURNEY_ID, PENDING_CODE_MS, PREFS,
  type ConfirmIntent, type JoinAttempt, type JourneyDoc, type PendingCode, type PlanksDoc, type WelcomeDraft,
} from '../docs';
import { lintCopy } from '@/core/copy';
import { groupCode, joinUrl } from '../codes';
import { meIn, partnerIn, pairStateOf } from '../logic/pairing';
import { ok, no, type CodeTicket, type Env, type MemberSetup, type RaftInfo, type Res } from '../ports';
import { news, t } from '../strings';
import type { JoinFailure, RewardReceipt, ShareOutcome } from '../types';
import { continueRestart, dropPlan, makePlan } from './restart';
import { answerDoc, journeyDoc, loadAll, markTiming, mergeMine, myDoc, quietly, readBasket } from './store';

export const TAG = {
  confirm: 'meta-onboarding:confirm',
  /** "They left you a first answer." */
  firstq: 'meta-onboarding:firstq',
  /** "Both are open." Its own tag, so clearing the one above never takes this one along. */
  reveal: 'meta-onboarding:firstq-open',
  basket: 'meta-onboarding:basket',
} as const;

// ---- start a Raft -----------------------------------------------------------------------------------------

/** Any Raft gets its journey, also one that was not started here; an existing one is left alone. */
export async function ensureJourney(env: Env, raft: RaftInfo): Promise<void> {
  if (journeyDoc(env)) return;
  await env.docs.update<JourneyDoc>(COLL.journey, JOURNEY_ID, (cur) => (cur ? undefined : { v: 1, startedAt: raft.createdAt }));
}

/** Marks a Raft I just started here, so its first member is asked about whoever comes aboard. Safe to repeat. */
export async function ensureLaunched(env: Env, raft: RaftInfo): Promise<void> {
  if (raft.launched || raft.me !== raft.firstAboard || raft.members.length > 1) return;
  await env.docs.merge(COLL.journey, JOURNEY_ID, { v: 1, startedAt: raft.createdAt, launched: true } satisfies JourneyDoc);
}

export async function launchRaft(env: Env, i: { raftName: string; me: MemberSetup }): Promise<Res<void, 'offline' | 'invalid'>> {
  const made = await env.identity.createRaft(i);
  if (!made.ok) return made;
  const raft = env.identity.raft();
  if (raft) {
    await ensureLaunched(env, raft);
    await env.docs.merge(COLL.planks, raft.me, { otter: true } satisfies PlanksDoc);
    await payOtter(env, raft.me);
  }
  env.prefs.set(PREFS.pendingCode, null);
  await env.identity.mintCode(); // without a code the invite screen simply asks again
  return ok(undefined);
}

/** Once per member; the mark is written after it went through. */
export async function payOtter(env: Env, me: string): Promise<void> {
  if (myDoc(env, me).joinSteps?.starter) return;
  if (await quietly('otter reward', () => env.money.grant('milestone.otter-made', me))) await mergeMine(env, me, { joinSteps: { starter: true } });
}

// ---- join --------------------------------------------------------------------------------------------------

export function savePendingCode(env: Env, code: string): void {
  env.prefs.set<PendingCode>(PREFS.pendingCode, { code, at: env.device.now() });
}
/** The kept code, unless it is older than seven days. */
export function readPendingCode(env: Env): string | undefined {
  const p = env.prefs.get<PendingCode | null>(PREFS.pendingCode, null);
  if (!p) return undefined;
  return env.device.now() - p.at <= PENDING_CODE_MS ? p.code : undefined;
}

/** The answer may still come: the seat could already be mine, so the attempt is kept and sent again. */
export const isUnsettled = (reason: JoinFailure): boolean => reason === 'offline' || reason === 'slow-down';
/** This phone asked for a seat with that code and never heard back. */
export const hasAttempt = (env: Env, code: string): boolean => env.prefs.get<JoinAttempt | null>(PREFS.attempt, null)?.code === code;

export async function joinRaft(env: Env, i: { code: string; me: MemberSetup; attemptId?: string }): Promise<Res<void, JoinFailure>> {
  const { code, me } = i;
  // Both are stored before the first try, so a lost answer can be asked for again, also after a restart.
  const kept = env.prefs.get<JoinAttempt | null>(PREFS.attempt, null);
  const attemptId = i.attemptId ?? (kept?.code === code ? kept.id : env.device.newId());
  env.prefs.set<JoinAttempt>(PREFS.attempt, { code, id: attemptId });
  savePendingCode(env, code);
  const res = await env.identity.joinByCode({ code, me, attemptId });
  if (!res.ok && isUnsettled(res.reason)) return res;
  env.prefs.set(PREFS.attempt, null);
  if (!res.ok) {
    env.prefs.set(PREFS.pendingCode, null);
    return res;
  }
  env.prefs.set(PREFS.pendingCode, null);
  markTiming(env, 'joinedAt');
  await loadAll(env);
  await finishJoin(env);
  return ok(undefined);
}

/** The steps after a join; each is skipped once its marker is in my private document. */
export async function finishJoin(env: Env): Promise<void> {
  const raft = env.identity.raft();
  if (!raft || !raft.launched || raft.me === raft.firstAboard || raft.members.length < 2) return;
  const done = myDoc(env, raft.me).joinSteps ?? {};
  if (!done.planks) {
    await env.docs.merge(COLL.planks, raft.me, { otter: true } satisfies PlanksDoc);
    await mergeMine(env, raft.me, { joinSteps: { planks: true } });
  }
  await payOtter(env, raft.me);
  if (!done.notice) {
    if (pairStateOf(raft) === 'awaiting-confirm') {
      await quietly('aboard notice', () => env.news.send({
        kind: 'pair.joined', cls: 'partner', tag: TAG.confirm, link: '/welcome/confirm', actionable: true,
        title: news('notice.joined.title', { name: meIn(raft).name }), body: news('notice.joined.body'),
      }));
    }
    await mergeMine(env, raft.me, { joinSteps: { notice: true } });
  }
  env.prefs.set(PREFS.pendingCode, null);
}

/** Leaves the Raft I started (alone aboard) and joins my person's. My draft survives every failure. */
export async function switchRaft(env: Env, draft: WelcomeDraft): Promise<Res<void, JoinFailure>> {
  const joining = draft.joining;
  if (!joining || !draft.name || !draft.color) return no('unknown');
  if (env.identity.raft()) {
    const left = await env.identity.leaveSoloRaft();
    if (!left.ok) return no(left.reason === 'offline' ? 'offline' : 'full');
  }
  return joinRaft(env, {
    code: joining.code,
    me: { name: draft.name, color: draft.color, otter: draft.otter },
  });
}

// ---- share --------------------------------------------------------------------------------------------------

/** A code that works right now: the live one, or a fresh one when it washed out. */
export async function liveCode(env: Env): Promise<Res<CodeTicket, 'offline' | 'full'>> {
  const cur = await env.identity.currentCode();
  if (cur.ok && cur.value && cur.value.expiresAt > env.device.now()) return ok(cur.value);
  return env.identity.mintCode();
}

export async function shareInvite(env: Env, code: string): Promise<ShareOutcome | 'blocked'> {
  const url = joinUrl(env.device.origin(), code);
  const text = t('share.text', { code: groupCode(code, '-') });
  let outcome = await env.device.share({ title: t('share.title'), text, url }) as ShareOutcome | 'unavailable';
  if (outcome === 'unavailable') {
    if (!(await env.device.copy(`${text} ${url}`))) return 'blocked';
    outcome = 'copied';
  }
  const raft = env.identity.raft();
  if (outcome !== 'dismissed' && raft) {
    await mergeMine(env, raft.me, { inviteShares: (myDoc(env, raft.me).inviteShares ?? 0) + 1 });
  }
  return outcome;
}

// ---- confirm and decline --------------------------------------------------------------------------------------

/**
 * The Wake checks a line's words, and a couple may call their Raft anything ("LOVE BOAT", "Mr and Mrs Otter"). When
 * the name would sink the line, or make it too long, the line does without it.
 */
export function pairedLine(raft: string, a: string, b: string): string {
  const line = news('feed.paired', { raft, a, b });
  const fits = Array.from(line).length <= FEED_LINE_MAX && lintCopy({ line }, { names: [a, b] }).length === 0;
  return fits ? line : news('feed.paired.plain');
}
const FEED_LINE_MAX = 90;

export type ConfirmOutcome = { kind: 'done'; receipt: RewardReceipt | null } | { kind: 'saved' } | { kind: 'gone' };

/** "Yes, that's my person." Offline the tap is kept and OnboardingHost makes it official later. */
export async function confirmYes(env: Env): Promise<ConfirmOutcome> {
  const raft = env.identity.raft();
  const partner = partnerIn(raft);
  if (!raft || !partner || raft.me !== raft.firstAboard) return { kind: 'gone' };
  const res = await env.identity.confirmPartner(partner.id);
  if (!res.ok) {
    if (res.reason === 'gone') {
      env.prefs.set(PREFS.confirmIntent, null);
      return { kind: 'gone' };
    }
    env.prefs.set<ConfirmIntent>(PREFS.confirmIntent, { memberId: partner.id, yes: true });
    return { kind: 'saved' };
  }
  env.prefs.set(PREFS.confirmIntent, null);
  await quietly('pairing time', () => env.docs.update<JourneyDoc>(COLL.journey, JOURNEY_ID, (cur) =>
    cur?.pairedAt ? undefined : { ...(cur ?? { v: 1, startedAt: raft.createdAt }), pairedAt: env.device.now() }));
  let receipt: RewardReceipt | null = null;
  await quietly('pairing reward', async () => {
    receipt = await env.money.grant('milestone.paired', raft.id);
  });
  await quietly('pairing feed line', () => env.news.post({
    kind: 'raft.paired', weight: 3, icon: '🪢', link: '/', sourceId: 'paired',
    line: pairedLine(raft.name, meIn(raft).name, partner.name),
  }));
  await quietly('confirm notice', () => env.news.resolve(TAG.confirm));
  return { kind: 'done', receipt };
}

/** Retries a kept "yes" once there is a connection. */
export async function retryConfirm(env: Env): Promise<ConfirmOutcome | null> {
  const intent = env.prefs.get<ConfirmIntent | null>(PREFS.confirmIntent, null);
  if (!intent) return null;
  const raft = env.identity.raft();
  if (!raft) return null;
  if (partnerIn(raft)?.id !== intent.memberId || pairStateOf(raft) !== 'awaiting-confirm') {
    env.prefs.set(PREFS.confirmIntent, null);
    return null;
  }
  return confirmYes(env);
}

/** "Not my person → Remove." Leaves me solo with a whole basket and a fresh code. */
export async function declinePartner(env: Env): Promise<Res<void, 'already-confirmed' | 'gone' | 'offline'>> {
  const raft = env.identity.raft();
  const partner = partnerIn(raft);
  if (!raft || !partner) return no('gone');
  await loadAll(env);
  const packed = readBasket(env, raft.me);
  const restart = env.identity.removal === 'restart';
  if (restart) makePlan(env);
  const res = await env.identity.removeUnconfirmedMember(partner.id);
  if (!res.ok) {
    if (env.identity.raft()) dropPlan(env); // still aboard: nothing happened
    return res;
  }
  env.prefs.set(PREFS.confirmIntent, null);
  if (restart) {
    await continueRestart(env);
    return ok(undefined);
  }
  const theirs = answerDoc(env, partner.id);
  if (theirs) { // whoever comes next opens a first question of their own
    await env.docs.merge(COLL.journey, JOURNEY_ID, { firstOpened: null });
    await env.docs.merge(COLL.me, raft.me, { leftCleared: null }, { private: true });
  }
  if (theirs) await env.docs.del(COLL.firstq, partner.id);
  for (const kind of ['note', 'gift'] as const) if (packed[kind]?.openedAt) await env.docs.merge(COLL.basket, kind, { openedAt: null });
  if (theirs && packed.answer) { // a seal only counts on a new document
    await env.docs.del(COLL.firstq, raft.me);
    await env.docs.set(COLL.firstq, raft.me, packed.answer, { sealed: FIRST_SEAL });
  }
  await quietly('confirm notice', () => env.news.resolve(TAG.confirm));
  await env.identity.mintCode();
  return ok(undefined);
}
