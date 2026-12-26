// Answers: what counts as one, what is on the shelf, what burns, and which stage a phone opens on. Pure.
import { cleanName } from '@/kits/rpg-ui';
import { DOC_V } from './types';
import type { AnswerDoc, Draft, Form, NightDoc, NightPrompt, Stage } from './types';

/** Longest answer per form, and of the second field where there is one. */
export const TEXT_MAX: Record<Form, number> = {
  open: 240, appreciation: 240, 'remember-when': 240, dream: 240, guess: 80, 'either-or': 80, 'co-written': 120, dare: 120, naming: 24,
};
export const EXTRA_MAX = 80;
/** The counter shows itself for the last characters only. */
export const COUNT_FROM = 30;

/** Forms this build has inputs for; an either-or without two options and any other form is an open question. */
export function formOf(p: Pick<NightPrompt, 'form' | 'options' | 'stems'>): Form {
  if (p.form === 'either-or') return p.options?.length === 2 ? 'either-or' : 'open';
  if (p.form === 'co-written') return p.stems?.length === 2 ? 'co-written' : 'open';
  return p.form in TEXT_MAX ? p.form : 'open';
}

export const tidyText = (s: string): string => s.replace(/\r\n?/g, '\n').replace(/[^\S\n]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/** What a reader counts as characters. */
export const lengthOf = (s: string): number => [...s].length;

export interface Written { text: string; extra: string | null; choice: 0 | 1 | null }
/** A draft as an answer, or null while something it needs is missing. */
export function toAnswer(prompt: Pick<NightPrompt, 'form' | 'options' | 'stems'>, d: Pick<Draft, 'text' | 'extra' | 'choice'>): Written | null {
  const form = formOf(prompt);
  const text = form === 'naming' ? cleanName(d.text, TEXT_MAX.naming) : tidyText(d.text);
  const extra = tidyText(d.extra ?? '');
  if (form === 'either-or') {
    if (d.choice === undefined || lengthOf(extra) > EXTRA_MAX) return null;
    return { text: prompt.options![d.choice], extra: extra || null, choice: d.choice };
  }
  if (!text || lengthOf(text) > TEXT_MAX[form]) return null;
  if (form === 'guess') return extra && lengthOf(extra) <= EXTRA_MAX ? { text, extra, choice: null } : null;
  return { text, extra: null, choice: null };
}
export function toDraft(prompt: Pick<NightPrompt, 'form' | 'options' | 'stems'>, x: AnswerDoc): Draft {
  return {
    promptId: x.promptId, text: formOf(prompt) === 'either-or' ? '' : x.text,
    ...(x.extra !== null ? { extra: x.extra } : {}), ...(x.choice !== null ? { choice: x.choice } : {}),
  };
}

export interface Pair { mine?: AnswerDoc; theirs?: AnswerDoc }
/** The lid is off once both are in, and only then. */
export const isOpen = (p: Pair): p is Required<Pair> => p.mine !== undefined && p.theirs !== undefined;
/** On the shelf, for both, exactly when both said keep. */
export const onShelf = (p: Pair): boolean => p.mine?.keep === 'keep' && p.theirs?.keep === 'keep';
/** One answer in and one missing. */
export const underLid = (p: Pair): boolean => (p.mine === undefined) !== (p.theirs === undefined);
/** My words may go now: I let them burn, and we have both read them. */
export const readyToBlank = (p: Pair): boolean =>
  isOpen(p) && p.mine.keep === 'burn' && p.mine.seenAt !== undefined && p.theirs.seenAt !== undefined && (p.mine.text !== '' || p.mine.extra !== null);
/** I tapped one of the two, and may still change my mind between keeping and tucking away. */
export const isBurnt = (x: AnswerDoc | undefined): boolean => x?.keep === 'burn';

/** Something at the Kettle is still waiting for me: my answer, or a lid I have not looked under. */
export const kettleWaits = (p: Pair): boolean => p.mine === undefined || (isOpen(p) && p.mine.seenAt === undefined);

/** Where this phone opens the night. Never stored. */
export function stageOf(o: { done: boolean; night: Pick<NightDoc, 'camp'> | undefined; pair: Pair; banterRead: boolean }): Stage {
  if (o.done && !kettleWaits(o.pair)) return 'banked';
  if (o.done || (o.night?.camp && o.banterRead)) return 'kettle';
  return o.night?.camp ? 'outcome' : 'settle';
}

export const answerId = (runId: string, memberId: string): string => `${runId}.${memberId}`;
/** This night's two answers out of all of them. */
export function pairOf(answers: readonly AnswerDoc[], runId: string, me: string): Pair {
  const mine = answers.find((x) => x.runId === runId && x.memberId === me);
  const theirs = answers.find((x) => x.runId === runId && x.memberId !== me);
  return { ...(mine ? { mine } : {}), ...(theirs ? { theirs } : {}) };
}
export const newAnswer = (night: NightDoc, me: string, w: Written, at: number): AnswerDoc =>
  ({ v: DOC_V, runId: night.runId, memberId: me, promptId: night.prompt.id, ...w, sealedAt: at });

const DRAFTS_KEPT = 5;
/** Drafts with one more, newest five nights. `null` drops this night's. */
export function withDraft(drafts: Record<string, Draft>, runId: string, d: Draft | null): Record<string, Draft> {
  const rest = Object.entries(drafts).filter(([id]) => id !== runId);
  return Object.fromEntries([...rest, ...(d ? [[runId, d] as [string, Draft]] : [])].slice(-DRAFTS_KEPT));
}
