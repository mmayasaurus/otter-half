// Small typed readers over the document port, shared by the operations.
import {
  COLL, CONFIRM_ID, JOURNEY_ID, PREFS, crateDocId, draftId,
  type AnswerView, type BasketDoc, type ConfirmDoc, type FirstAnswerDoc, type JourneyDoc, type MyDoc, type PlanksDoc, type Timings,
} from '../docs';
import type { BasketDocs } from '../logic/basket';
import type { Env, StoredDoc } from '../ports';
import type { MemberId } from '../types';

export const journeyDoc = (env: Env): JourneyDoc | undefined => env.docs.get<JourneyDoc>(COLL.journey, JOURNEY_ID)?.data;
export const confirmDoc = (env: Env): ConfirmDoc | undefined => env.docs.get<ConfirmDoc>(COLL.journey, CONFIRM_ID)?.data;
export const myDoc = (env: Env, me: MemberId): MyDoc => env.docs.get<MyDoc>(COLL.me, me)?.data ?? {};
export const planksDoc = (env: Env, id: MemberId): PlanksDoc | undefined => env.docs.get<PlanksDoc>(COLL.planks, id)?.data;
type StoredAnswer = Pick<StoredDoc<FirstAnswerDoc>, 'id' | 'data' | 'createdBy' | 'locked'>;
/** A sealed answer has no content to read, only an author. */
export function answerView(doc: StoredAnswer | undefined): AnswerView | undefined {
  if (!doc) return undefined;
  if (doc.locked || !doc.data) return { memberId: doc.createdBy, questionId: '', text: '', locked: true };
  return doc.data;
}
export const answerDoc = (env: Env, id: string): AnswerView | undefined => answerView(env.docs.get<FirstAnswerDoc>(COLL.firstq, id));
export const crateOpen = (env: Env, crate: string, who: MemberId): boolean => env.docs.get(COLL.crates, crateDocId(crate, who)) !== undefined;

export const mergeMine = (env: Env, me: MemberId, patch: MyDoc): Promise<void> => env.docs.merge(COLL.me, me, patch, { private: true });

/** The basket's six possible documents out of the two loaded collections. */
export function basketDocs(
  basket: readonly Pick<StoredDoc<BasketDoc>, 'id' | 'data'>[],
  firstq: readonly StoredAnswer[],
  packer: MemberId,
): BasketDocs {
  const b = (id: string) => basket.find((d) => d.id === id)?.data;
  const q = (id: string) => answerView(firstq.find((d) => d.id === id));
  return {
    note: b('note'), noteDraft: b(draftId('note')),
    gift: b('gift'), giftDraft: b(draftId('gift')),
    answer: q(packer), answerDraft: q(draftId(packer)),
  };
}
export function readBasket(env: Env, packer: MemberId): BasketDocs {
  const b = (id: string) => env.docs.get<BasketDoc>(COLL.basket, id)?.data;
  return {
    note: b('note'), noteDraft: b(draftId('note')),
    gift: b('gift'), giftDraft: b(draftId('gift')),
    answer: answerDoc(env, packer), answerDraft: answerDoc(env, draftId(packer)),
  };
}

export const loadAll = (env: Env): Promise<unknown> => Promise.all(Object.values(COLL).map((c) => env.docs.load(c)));

/** Device-only timings for the diagnostics screen; the first value of each stays. */
export function markTiming(env: Env, key: keyof Timings): void {
  const cur = env.prefs.get<Timings>(PREFS.timings, {});
  if (cur[key] === undefined) env.prefs.set<Timings>(PREFS.timings, { ...cur, [key]: env.device.now() });
}

/** A reward, notice or feed line must never break the thing it celebrates. True when it went through. */
export async function quietly(label: string, job: () => Promise<unknown>): Promise<boolean> {
  try {
    await job();
    return true;
  } catch (error) {
    console.warn(`[meta-onboarding] ${label} did not go through:`, error);
    return false;
  }
}
