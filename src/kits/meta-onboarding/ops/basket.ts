// The basket and the first question: drafts, tucking, opening, answering (spec 4.9).
//
// A draft is its own private document next to the shared one ('note.draft' beside 'note'), so tucking in is a
// plain write that also works at sea; only changing or taking back something already tucked in needs the server,
// because it must lose against an opening that happened meanwhile.
import { OfflineError } from '@/core/sdk';
import {
  COLL, FIRST_SEAL, JOURNEY_ID, draftId,
  type BasketDoc, type FirstAnswerDoc, type JourneyDoc,
} from '../docs';
import { basketOf, cleanBody, lateDrafts, type Body } from '../logic/basket';
import { meIn, partnerIn } from '../logic/pairing';
import { questionById } from '../content/questions';
import type { Env, RaftInfo } from '../ports';
import { news } from '../strings';
import type { BasketKind, FirstQuestion, RewardReceipt, TuckResult } from '../types';
import { TAG } from './pairing';
import { answerDoc, journeyDoc, markTiming, mergeMine, myDoc, quietly, readBasket } from './store';

export const NOTHING: RewardReceipt = { grantId: '', shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false };

const mustRaft = (env: Env): RaftInfo => {
  const raft = env.identity.raft();
  if (!raft) throw new Error('meta-onboarding: this needs a Raft');
  return raft;
};
const place = (kind: BasketKind, me: string): { coll: string; id: string } =>
  kind === 'answer' ? { coll: COLL.firstq, id: me } : { coll: COLL.basket, id: kind };

function toDoc(body: Body, me: string): BasketDoc | FirstAnswerDoc {
  if (body.kind === 'answer') return { memberId: me, questionId: body.questionId, text: body.text, viaBasket: true };
  if (body.kind === 'note') return { kind: 'note', from: me, text: body.text };
  return { kind: 'gift', from: me, giftId: body.giftId, ...(body.tag ? { tag: body.tag } : null) };
}
const bodyOf = (kind: BasketKind, doc: BasketDoc | FirstAnswerDoc | undefined): Body | null => (doc ? cleanBody(kind, doc) : null);

/** Changes something already tucked in; false when it was opened (or taken out) meanwhile. */
async function change(env: Env, kind: BasketKind, body: Body): Promise<boolean> {
  const raft = mustRaft(env);
  const { coll, id } = place(kind, raft.me);
  const partner = partnerIn(raft);
  if (kind === 'answer' && partner && answerDoc(env, partner.id)) return false; // both are in: they are open
  let applied = false;
  await env.docs.update<BasketDoc | FirstAnswerDoc>(coll, id, (cur) => {
    applied = cur !== undefined && !('openedAt' in cur && cur.openedAt);
    return applied ? toDoc(body, raft.me) : undefined;
  });
  if (applied && body.kind === 'answer') await env.docs.merge(COLL.journey, JOURNEY_ID, { firstQuestionId: body.questionId });
  return applied;
}

/** Keeps a draft; over something tucked in it changes that in place. An empty value forgets the draft. */
export async function saveDraft(env: Env, kind: BasketKind, value: unknown): Promise<boolean> {
  const raft = mustRaft(env);
  const { coll, id } = place(kind, raft.me);
  const body = cleanBody(kind, value);
  if (env.docs.get(coll, id)) return body ? change(env, kind, body) : false;
  if (body) await env.docs.set(coll, draftId(id), toDoc(body, raft.me), { private: true });
  else if (env.docs.get(coll, draftId(id))) await env.docs.del(coll, draftId(id));
  return true;
}

export async function tuck(env: Env, kind: BasketKind, opts: { late?: boolean } = {}): Promise<TuckResult> {
  const raft = mustRaft(env);
  const { coll, id } = place(kind, raft.me);
  const docs = readBasket(env, raft.me);
  const doc = kind === 'answer' ? docs.answerDraft : docs[`${kind}Draft`];
  if (basketOf(docs).openedAt !== undefined && !opts.late) return { ok: false, reason: 'opened' };
  const body = bodyOf(kind, doc);
  if (!body) return { ok: false, reason: 'empty' };
  if (body.kind === 'answer') {
    const chosen = journeyDoc(env)?.firstQuestionId;
    const alone = raft.members.length < 2;
    if (!alone && chosen && chosen !== body.questionId) return { ok: false, reason: 'opened' };
    if (alone || !chosen) await env.docs.merge(COLL.journey, JOURNEY_ID, { firstQuestionId: body.questionId });
  }
  await env.docs.set(coll, id, toDoc(body, raft.me), kind === 'answer' ? { sealed: FIRST_SEAL } : undefined);
  await env.docs.del(coll, draftId(id));
  if (body.kind === 'answer') await answered(env, raft, { viaBasket: true });
  return { ok: true };
}

/** Makes a tucked item a private draft again; false once the basket was opened. */
export async function untuck(env: Env, kind: BasketKind): Promise<boolean> {
  const raft = mustRaft(env);
  const { coll, id } = place(kind, raft.me);
  const partner = partnerIn(raft);
  const isOpen = (): boolean => basketOf(readBasket(env, raft.me)).openedAt !== undefined
    || (kind === 'answer' && partner !== undefined && answerDoc(env, partner.id) !== undefined);
  const body = bodyOf(kind, env.docs.get<BasketDoc | FirstAnswerDoc>(coll, id)?.data);
  if (!body || isOpen()) return false;
  // One step on the server, which loses if the receiver opened it a moment ago.
  const out = await env.docs.makePrivate<BasketDoc | FirstAnswerDoc>(coll, id, { id: draftId(id), data: toDoc(body, raft.me) },
    (cur) => !('openedAt' in cur && cur.openedAt) && !isOpen());
  if (!out) return false;
  if (kind === 'answer') await env.docs.merge(COLL.journey, JOURNEY_ID, { firstQuestionId: null });
  return true;
}

/** Hands over every draft that never got tucked in and tells my person once. */
export async function handOver(env: Env): Promise<number> {
  const raft = mustRaft(env);
  const docs = readBasket(env, raft.me);
  const kinds = lateDrafts(basketOf(docs), { answered: docs.answer !== undefined, chosenId: journeyDoc(env)?.firstQuestionId });
  let n = 0;
  for (const kind of kinds) if ((await tuck(env, kind, { late: true })).ok) n += 1;
  if (n > 0) {
    await quietly('basket notice', () => env.news.send({
      kind: 'gift.arrived', cls: 'partner', tag: TAG.basket, link: '/welcome/basket', actionable: true, sealed: true,
      title: news('notice.basket.title', { name: meIn(raft).name }),
    }));
  }
  return n;
}

/** Compare-and-set, so it never wipes out a change that landed in the same instant; at sea the mark waits in the queue. */
async function markOpened(env: Env, kind: 'note' | 'gift', openedAt: number): Promise<void> {
  try {
    await env.docs.update<BasketDoc>(COLL.basket, kind, (cur) => (cur && !cur.openedAt ? { ...cur, openedAt } : undefined));
  } catch (error) {
    if (!isOffline(error)) throw error;
    await env.docs.merge(COLL.basket, kind, { openedAt });
  }
}

/** Receiver only. */
export async function openBasket(env: Env, grantItem?: (ref: string, to: string) => Promise<void>): Promise<void> {
  const raft = mustRaft(env);
  const from = partnerIn(raft);
  if (!from || raft.me === raft.firstAboard) return;
  const docs = readBasket(env, from.id);
  const at = env.device.now();
  for (const kind of ['note', 'gift'] as const) {
    if (docs[kind] && !docs[kind].openedAt) await markOpened(env, kind, at);
  }
  if (docs.gift?.giftId && !docs.gift.openedAt && grantItem) {
    const ref = docs.gift.giftId;
    await quietly('gift item', () => grantItem(ref, raft.me));
  }
  markTiming(env, 'firstBeatAt');
  await quietly('basket notice', () => env.news.resolve(TAG.basket));
}

// ---- first question --------------------------------------------------------------------------------------------

/** First write wins: resolves with the question the Raft actually has. */
export async function chooseQuestion(env: Env, id: string): Promise<FirstQuestion> {
  const raft = mustRaft(env);
  const wanted = questionById(id);
  if (!wanted) throw new Error(`meta-onboarding: unknown first question "${id}"`);
  const known = questionById(journeyDoc(env)?.firstQuestionId);
  if (known) return known;
  if (raft.members.length < 2) {
    await env.docs.merge(COLL.journey, JOURNEY_ID, { firstQuestionId: id });
    return wanted;
  }
  let winner = id;
  await env.docs.update<JourneyDoc>(COLL.journey, JOURNEY_ID, (cur) => {
    if (cur?.firstQuestionId) {
      winner = cur.firstQuestionId;
      return undefined;
    }
    winner = id;
    return { ...(cur ?? { v: 1, startedAt: raft.createdAt }), firstQuestionId: id };
  });
  return questionById(winner) ?? wanted;
}

/** Tucks my answer straight in. Once my person's answer exists too, mine can no longer change. */
export async function answerFirst(env: Env, text: string): Promise<RewardReceipt> {
  const raft = mustRaft(env);
  const partner = partnerIn(raft);
  const theirs = partner ? answerDoc(env, partner.id) : undefined;
  const mine = answerDoc(env, raft.me);
  if (mine && theirs) return NOTHING;
  const questionId = journeyDoc(env)?.firstQuestionId ?? theirs?.questionId;
  const body = cleanBody('answer', { questionId, text });
  if (!body || body.kind !== 'answer') return NOTHING;
  await env.docs.set(COLL.firstq, raft.me, { memberId: raft.me, questionId: body.questionId, text: body.text } satisfies FirstAnswerDoc, { sealed: FIRST_SEAL });
  if (env.docs.get(COLL.firstq, draftId(raft.me))) await env.docs.del(COLL.firstq, draftId(raft.me));
  return answered(env, raft, { viaBasket: false });
}

/** Rewards, the day stamp and the one notice that follow a tucked answer. Asked for once per member. */
async function answered(env: Env, raft: RaftInfo, i: { viaBasket: boolean }): Promise<RewardReceipt> {
  if (myDoc(env, raft.me).answered) return NOTHING;
  await mergeMine(env, raft.me, { answered: true });
  let receipt = NOTHING;
  await quietly('answer reward', async () => {
    receipt = await env.money.grant('ritual.question', 'first-question');
  });
  await quietly('question pair', async () => {
    const pair = await env.money.pairHalf('pair.question', 'meta-onboarding:first-question');
    receipt = { ...receipt, pearls: receipt.pearls + pair.pearls, bondXp: receipt.bondXp + pair.bondXp, levelUp: receipt.levelUp ?? pair.levelUp };
  });
  await quietly('day stamp', () => env.days.stampRitual());

  const partner = partnerIn(raft);
  const both = partner !== undefined && answerDoc(env, partner.id) !== undefined;
  if (both) {
    await quietly('answer notice', () => env.news.resolve(TAG.firstq));
    await quietly('reveal notice', () => env.news.send({
      kind: 'question.reveal', cls: 'turn', tag: TAG.firstq, link: '/welcome/first-question',
      title: news('notice.reveal.title'), body: news('notice.reveal.body'),
    }));
    await quietly('question feed line', () => env.news.post({
      kind: 'question.first', weight: 2, icon: '🐚', link: '/welcome/first-question', sourceId: 'first-question', line: news('feed.question'),
    }));
  } else if (partner && !i.viaBasket) {
    await quietly('answer notice', () => env.news.send({
      kind: 'question.left', cls: 'partner', tag: TAG.firstq, link: '/welcome/first-question', actionable: true,
      title: news('notice.left.title', { name: meIn(raft).name }), body: news('notice.left.body'),
    }));
  }
  return receipt;
}

export const isOffline = (error: unknown): boolean => error instanceof OfflineError || (error as Error | null)?.name === 'OfflineError';
