// "Start over" on a server that cannot remove one member: the Raft is dissolved and set out again with the same
// name, the same me and my basket repacked (spec 4.6). The plan is on this phone before anything happens, so an
// app that closes half way carries on from the first unfinished step.
import {
  COLL, FIRST_SEAL, JOURNEY_ID, PREFS, draftId,
  type BasketDoc, type FirstAnswerDoc, type JourneyDoc, type MyDoc, type PlanksDoc,
} from '../docs';
import type { BasketDocs } from '../logic/basket';
import { meIn } from '../logic/pairing';
import type { Env, MemberSetup } from '../ports';
import type { RaftId } from '../types';
import { loadAll, mergeMine, myDoc, readBasket } from './store';

export interface RestartPlan { old: RaftId; raftName: string; me: MemberSetup; packed: BasketDocs; mine: MyDoc }

export const restartPlan = (env: Env): RestartPlan | null => env.prefs.get<RestartPlan | null>(PREFS.restart, null);
export const dropPlan = (env: Env): void => env.prefs.set(PREFS.restart, null);

export function makePlan(env: Env): void {
  const raft = env.identity.raft();
  if (!raft) return;
  const { name, color, otter } = meIn(raft);
  env.prefs.set<RestartPlan>(PREFS.restart, { old: raft.id, raftName: raft.name, me: { name, color, otter }, packed: readBasket(env, raft.me), mine: myDoc(env, raft.me) });
}

const running = new WeakSet<Env>();
/** Safe to call at any time; false when there was nothing to do or it has to wait for a connection. */
export async function continueRestart(env: Env): Promise<boolean> {
  const plan = restartPlan(env);
  if (!plan || running.has(env)) return false;
  running.add(env);
  try {
    let raft = env.identity.raft();
    if (raft?.id === plan.old) { // it ended before the Raft was dissolved: nothing happened, the question is asked again
      dropPlan(env);
      return false;
    }
    if (!raft) {
      if (!(await env.identity.createRaft({ raftName: plan.raftName, me: plan.me })).ok) return false;
      raft = env.identity.raft();
    }
    if (!raft) return false;
    await loadAll(env);
    if (raft.members.length === 1) await repack(env, raft.me, raft.createdAt, plan);
    dropPlan(env);
    await env.identity.mintCode();
    return true;
  } finally {
    running.delete(env);
  }
}

function sealedAgain<T extends BasketDoc | FirstAnswerDoc>(doc: T, owner: Partial<T>): T {
  const copy = { ...doc, ...owner };
  if ('openedAt' in copy) delete copy.openedAt;
  return copy;
}

async function repack(env: Env, me: string, startedAt: number, { packed, mine }: RestartPlan): Promise<void> {
  const { docs } = env;
  await docs.merge(COLL.journey, JOURNEY_ID, {
    v: 1, startedAt, launched: true, ...(packed.answer ? { firstQuestionId: packed.answer.questionId } : null),
  } satisfies JourneyDoc);
  await docs.merge(COLL.planks, me, { otter: true } satisfies PlanksDoc);
  for (const kind of ['note', 'gift'] as const) {
    const tucked = packed[kind];
    const draft = packed[`${kind}Draft`];
    if (tucked) await docs.set(COLL.basket, kind, sealedAgain(tucked, { from: me }));
    if (draft) await docs.set(COLL.basket, draftId(kind), sealedAgain(draft, { from: me }), { private: true });
  }
  if (packed.answer) await docs.set(COLL.firstq, me, sealedAgain(packed.answer, { memberId: me, viaBasket: true }), { sealed: FIRST_SEAL });
  if (packed.answerDraft) await docs.set(COLL.firstq, draftId(me), sealedAgain(packed.answerDraft, { memberId: me }), { private: true });
  await mergeMine(env, me, { ...(mine.seen ? { seen: mine.seen } : null), ...(mine.nudgesAnswered ? { nudgesAnswered: true } : null) });
}
