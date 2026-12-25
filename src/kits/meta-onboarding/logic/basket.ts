// The welcome basket and the first question as pure functions over their documents (spec 4.9).
import type { AnswerView, BasketDoc, GiftBody } from '../docs';
import { LIMIT } from '../docs';
import { giftById } from '../content/gifts';
import { FIRST_QUESTIONS, questionById } from '../content/questions';
import type { Basket, BasketKind, FirstQuestion } from '../types';
import { shuffled, tidyText } from './text';

export interface BasketDocs {
  note?: BasketDoc; noteDraft?: BasketDoc;
  gift?: BasketDoc; giftDraft?: BasketDoc;
  answer?: AnswerView; answerDraft?: AnswerView;
}

export type Body = { kind: 'note'; text: string } | ({ kind: 'gift' } & GiftBody) | { kind: 'answer'; questionId: string; text: string };

/** Turns whatever a screen passes into a clean body, or null when there is nothing worth keeping. */
export function cleanBody(kind: BasketKind, value: unknown): Body | null {
  const v = (value ?? {}) as Record<string, unknown>;
  if (kind === 'note') {
    const text = tidyText(typeof value === 'string' ? value : v.text, LIMIT.note);
    return text ? { kind, text } : null;
  }
  if (kind === 'gift') {
    const giftId = typeof value === 'string' ? value : v.giftId;
    if (typeof giftId !== 'string' || !giftById(giftId)) return null;
    const tag = tidyText(v.tag, LIMIT.tag);
    return tag ? { kind, giftId, tag } : { kind, giftId };
  }
  const questionId = typeof v.questionId === 'string' ? v.questionId : '';
  const text = tidyText(v.text, LIMIT.answer);
  return questionById(questionId) && text ? { kind, questionId, text } : null;
}

export function basketOf(d: BasketDocs): Basket {
  const out: Basket = { tuckedCount: 0 };
  const note = d.note ?? d.noteDraft;
  if (note?.text) out.note = { text: note.text, state: d.note ? 'tucked' : 'draft' };
  const gift = d.gift ?? d.giftDraft;
  if (gift?.giftId) out.gift = { giftId: gift.giftId, ...(gift.tag ? { tag: gift.tag } : null), state: d.gift ? 'tucked' : 'draft' };
  // A locked answer is my person's; whichever way it came, it belongs with what they left for me.
  const viaBasket = d.answer?.viaBasket || d.answer?.locked ? d.answer : undefined;
  const answer = viaBasket ?? (d.answer ? undefined : d.answerDraft);
  if (answer?.text || answer?.locked) out.answer = { questionId: answer.questionId, text: answer.text, state: viaBasket ? 'tucked' : 'draft' };
  out.tuckedCount = [d.note, d.gift, viaBasket].filter(Boolean).length;
  const opened = [d.note?.openedAt, d.gift?.openedAt].filter((x): x is number => typeof x === 'number');
  if (opened.length) out.openedAt = Math.min(...opened);
  return out;
}

/** The same three questions on both phones. */
export const offeredQuestions = (raftId: string): FirstQuestion[] => shuffled(FIRST_QUESTIONS, raftId).slice(0, 3);

export interface FirstQuestionView { question: FirstQuestion | null; mine?: string; theirs?: string; theirsWaiting: boolean }
/** I see my partner's answer if and only if my own tucked answer exists; the server's seal enforces it. */
export function firstQuestionView(i: { chosenId?: string; mine?: AnswerView; theirs?: AnswerView }): FirstQuestionView {
  const id = i.chosenId ?? i.mine?.questionId ?? i.theirs?.questionId;
  return {
    question: questionById(id),
    mine: i.mine?.text,
    theirs: i.mine && !i.theirs?.locked ? i.theirs?.text : undefined,
    theirsWaiting: Boolean(i.theirs) && !i.mine,
  };
}

/** Drafts that were never tucked and could still be handed over. */
export function lateDrafts(b: Basket, a: { answered: boolean; chosenId?: string }): BasketKind[] {
  const out: BasketKind[] = [];
  if (b.note?.state === 'draft') out.push('note');
  if (b.gift?.state === 'draft') out.push('gift');
  if (b.answer?.state === 'draft' && !a.answered && (!a.chosenId || a.chosenId === b.answer.questionId)) out.push('answer');
  return out;
}

/** A note or a gift is tucked in that the receiver has not unwrapped yet. (An answer opens by answering.) */
export function stillWrapped(d: BasketDocs): boolean {
  return [d.note, d.gift].some((x) => x !== undefined && typeof x.openedAt !== 'number');
}
