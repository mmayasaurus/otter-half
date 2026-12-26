// My half as a draft and as a sealed body (spec 4.3). Pure.
import type { Ask, Draft, HalfBody, Length, Step, TopicWords } from '../types';
import { stepsOf } from './room';

export const MAX = { thanks: 500, well: 500, week: 500, about: 500, love: 300, feel: 120, title: 80, ask: 200, plan: 120, prep: 280, sharedWeek: 280, notes: 50 } as const;

export const emptyDraft = (length: Length, now: number): Draft => ({ v: 1, length, step: 'thanks', at: now, body: {}, usedPrep: [], hintsDismissed: [] });

const filled = (s: string | undefined): s is string => !!s?.trim();
/** Given means it has left: it holds the id of the note in the jar. */
export const thanksGiven = (d: Pick<Draft, 'body'>): boolean => !!d.body.thanks?.id;
/** "about" or "I would love" is enough for a topic; a feeling word on its own is not one yet. */
export const isTopic = (t: TopicWords | undefined): t is TopicWords => filled(t?.about) || filled(t?.love);
const isAsk = (a: Ask | undefined): a is Ask => !!a && (a.currents.length > 0 || filled(a.line));

/** Does this step hold words of mine? */
export function stepFilled(d: Draft, step: Step): boolean {
  switch (step) {
    case 'thanks': return thanksGiven(d);
    case 'well': return filled(d.body.well?.text);
    case 'week': return filled(d.body.week?.text);
    case 'topic': return isTopic(d.topic);
    case 'ask': return isAsk(d.body.ask);
    case 'plan': return filled(d.body.plan);
    default: return false;
  }
}
const ALL = stepsOf('standard');
/** Enough to tuck in: one step with something in it. */
export const canTuckIn = (d: Draft): boolean => ALL.some((s) => stepFilled(d, s));
/** Worth offering to carry on with, unsent thank-you and half-written topic included. */
export const hasContent = (d: Draft | undefined | null): boolean =>
  !!d && (canTuckIn(d) || filled(d.body.thanks?.text) || (d.topic?.feel?.words.length ?? 0) > 0 || filled(d.topic?.feel?.text));

/** Switching to Quick never hides words that were already written. */
export const lengthFor = (d: Draft | undefined | null, wanted: Length): Length =>
  d && wanted === 'quick' && ALL.some((s) => !stepsOf('quick').includes(s) && stepFilled(d, s)) ? 'standard' : wanted;

const answer = (a: { q?: string; text: string }): { q?: string; text: string } => ({ ...(a.q ? { q: a.q } : {}), text: a.text.trim() });

/** What gets sealed: only what was filled in, and only that a topic exists, never its words. */
export function bodyOf(d: Draft): HalfBody {
  const { thanks, well, week, ask, plan } = d.body;
  return {
    v: 1,
    length: d.length,
    ...(thanks?.id ? { thanks } : {}),
    ...(well && filled(well.text) ? { well: answer(well) } : {}),
    ...(week && filled(week.text) ? { week: answer(week) } : {}),
    ...(isAsk(ask) ? { ask: { currents: ask.currents.slice(0, 2), ...(filled(ask.line) ? { line: ask.line.trim() } : {}), ...(ask.q ? { q: ask.q } : {}) } } : {}),
    ...(filled(plan) ? { plan: plan.trim() } : {}),
    ...(isTopic(d.topic) ? { hasTopic: true as const } : {}),
  };
}
export function topicOf(d: Draft): TopicWords | null {
  if (!isTopic(d.topic)) return null;
  const { feel, about, love } = d.topic;
  return {
    ...(feel && (feel.words.length > 0 || filled(feel.text)) ? { feel: { words: feel.words.slice(0, 3), ...(filled(feel.text) ? { text: feel.text.trim() } : {}) } } : {}),
    ...(filled(about) ? { about: about.trim() } : {}),
    ...(filled(love) ? { love: love.trim() } : {}),
  };
}
/** Back from a sealed half to a draft, for Edit (with `editing`) and Take it back. */
export function draftFrom(body: HalfBody, topic: TopicWords | null, now: number, editing?: string): Draft {
  const { v: _v, length, hasTopic: _t, ...rest } = body;
  return {
    ...emptyDraft(length, now), body: rest, ...(topic ? { topic: { feel: topic.feel, about: topic.about, love: topic.love } } : {}), ...(editing ? { editing } : {}),
  };
}

/** Typing a second time into a text that a note was already dropped into: insert at the caret with tidy spacing. */
export function insertAt(text: string, note: string, caret: number | null, max: number): string {
  const at = caret === null ? text.length : Math.min(Math.max(0, caret), text.length);
  const before = text.slice(0, at);
  const after = text.slice(at);
  const glue = before && !/\s$/.test(before) ? ' ' : '';
  const tail = after && !/^\s/.test(after) ? ' ' : '';
  return `${before}${glue}${note}${tail}${after}`.slice(0, max);
}

/** Words that come back never push newer ones out: they fill the steps that are still empty. */
export function putBack(current: Draft | undefined | null, back: Draft): Draft {
  if (!current || !hasContent(current)) return back;
  const kept = Object.fromEntries(ALL.filter((s) => s !== 'topic' && (stepFilled(current, s) || (s === 'thanks' && current.body.thanks))).map((s) => [s, current.body[s as keyof Draft['body']]]));
  return {
    ...current, length: lengthFor({ ...back, topic: back.topic ?? current.topic }, current.length), body: { ...back.body, ...kept }, topic: isTopic(current.topic) ? current.topic : back.topic,
  };
}
