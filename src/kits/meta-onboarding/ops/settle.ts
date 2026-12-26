// What follows from the state of the Raft, worked out from the documents and safe to repeat. The screens do all of it as
// they go; OnboardingHost runs this whenever something changed, for whatever they could not know or finish: both
// acting in the same moment, a reward that did not go through, a gift opened before there was a place for it.
import type { Env } from '../ports';
import { giveGift, settleAnswers } from './basket';
import { settleCrates } from './journey';
import { payOtter } from './pairing';
import { planksDoc, quietly } from './store';

const last = new WeakMap<Env, Promise<void>>();

/** One run at a time per phone; a call during a run waits for it, so nothing that changed meanwhile is missed. */
export function settle(env: Env, grantItem?: (ref: string, to: string) => Promise<void>): Promise<void> {
  const next = (last.get(env) ?? Promise.resolve()).then(() => settleNow(env, grantItem));
  last.set(env, next);
  return next;
}

async function settleNow(env: Env, grantItem?: (ref: string, to: string) => Promise<void>): Promise<void> {
  const raft = env.identity.raft();
  if (!raft) return;
  await quietly('otter reward', async () => { if (planksDoc(env, raft.me)?.otter) await payOtter(env, raft.me); });
  await quietly('first answers', () => settleAnswers(env, raft));
  await quietly('crates', () => settleCrates(env, raft));
  await quietly('gift', () => giveGift(env, grantItem));
}
