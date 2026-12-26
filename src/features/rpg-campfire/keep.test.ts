import { describe, expect, it } from 'vitest';
import { formOf, isOpen, kettleWaits, onShelf, pairOf, readyToBlank, stageOf, TEXT_MAX, tidyText, toAnswer, toDraft, underLid, withDraft } from './keep';
import type { AnswerDoc, Form, Keep } from './types';

const ans = (over: Partial<AnswerDoc> = {}): AnswerDoc => ({ v: 1, runId: 'r', memberId: 'a', promptId: 'p', text: 'words', extra: null, choice: null, sealedAt: 1, ...over });
const theirs = (over: Partial<AnswerDoc> = {}): AnswerDoc => ans({ memberId: 'b', ...over });

describe('an answer', () => {
  it('needs words, and not too many', () => {
    for (const form of ['open', 'appreciation', 'remember-when', 'dream', 'dare'] as Form[]) {
      expect(toAnswer({ form }, { text: '  \n ' })).toBeNull();
      expect(toAnswer({ form }, { text: ' ok ' })).toEqual({ text: 'ok', extra: null, choice: null });
      expect(toAnswer({ form }, { text: 'x'.repeat(TEXT_MAX[form]) })).not.toBeNull();
      expect(toAnswer({ form }, { text: 'x'.repeat(TEXT_MAX[form] + 1) })).toBeNull();
    }
    expect(toAnswer({ form: 'open' }, { text: '🦦'.repeat(240) })).not.toBeNull();
  });
  it('a guess needs both halves', () => {
    expect(toAnswer({ form: 'guess' }, { text: 'rain' })).toBeNull();
    expect(toAnswer({ form: 'guess' }, { text: '', extra: 'toast' })).toBeNull();
    expect(toAnswer({ form: 'guess' }, { text: 'rain', extra: ' toast ' })).toEqual({ text: 'rain', extra: 'toast', choice: null });
  });
  it('either-or needs a pick; the reason is a bonus', () => {
    const p = { form: 'either-or' as const, options: ['Library', 'Slide'] as [string, string] };
    expect(toAnswer(p, { text: '', extra: 'because' })).toBeNull();
    expect(toAnswer(p, { text: '', choice: 1 })).toEqual({ text: 'Slide', extra: null, choice: 1 });
    expect(toAnswer(p, { text: '', choice: 0, extra: 'x'.repeat(81) })).toBeNull();
    expect(formOf({ form: 'either-or' })).toBe('open');
    expect(formOf({ form: 'something-new' as Form })).toBe('open');
  });
  it('a name is one tidy line', () => {
    expect(toAnswer({ form: 'naming' }, { text: '  Gerald\n the   Damp ' })!.text).toBe('Gerald the Damp');
    expect([...toAnswer({ form: 'naming' }, { text: 'n'.repeat(60) })!.text]).toHaveLength(24);
  });
  it('blank lines collapse, line breaks stay', () => {
    expect(tidyText(' a\r\n\r\n \n\nb\nc ')).toBe('a\n\nb\nc');
  });
  it('goes back to being the draft it was', () => {
    const p = { form: 'either-or' as const, options: ['Library', 'Slide'] as [string, string] };
    expect(toDraft(p, ans({ text: 'Library', choice: 0, extra: 'quiet' }))).toEqual({ promptId: 'p', text: '', extra: 'quiet', choice: 0 });
    expect(toDraft({ form: 'open' }, ans())).toEqual({ promptId: 'p', text: 'words' });
  });
});

describe('keeping', () => {
  it('takes both, and only both', () => {
    const all: (Keep | undefined)[] = ['keep', 'burn', 'hidden', undefined];
    for (const a of all) for (const b of all) expect(onShelf({ mine: ans({ keep: a }), theirs: theirs({ keep: b }) })).toBe(a === 'keep' && b === 'keep');
    expect(onShelf({ mine: ans({ keep: 'keep' }) })).toBe(false);
  });
  it('my words burn once both have read them, and once', () => {
    const mine = ans({ keep: 'burn', seenAt: 5 });
    expect(readyToBlank({ mine, theirs: theirs() })).toBe(false);
    expect(readyToBlank({ mine, theirs: theirs({ seenAt: 6 }) })).toBe(true);
    expect(readyToBlank({ mine: { ...mine, text: '' }, theirs: theirs({ seenAt: 6 }) })).toBe(false);
    expect(readyToBlank({ mine: { ...mine, keep: 'keep' }, theirs: theirs({ seenAt: 6, keep: 'burn' }) })).toBe(false);
  });
  it('finds the two halves of one night', () => {
    const docs = [ans(), theirs(), ans({ runId: 'q' })];
    expect(pairOf(docs, 'r', 'a')).toEqual({ mine: docs[0], theirs: docs[1] });
    expect(underLid(pairOf(docs, 'q', 'b'))).toBe(true);
    expect(underLid(pairOf(docs, 'r', 'b'))).toBe(false);
    expect(isOpen(pairOf(docs, 'r', 'b'))).toBe(true);
    expect(underLid(pairOf(docs, 'none', 'b'))).toBe(false);
  });
  it('drafts keep the newest five', () => {
    let d = {};
    for (let i = 0; i < 7; i++) d = withDraft(d, `r${i}`, { promptId: 'p', text: String(i) });
    expect(Object.keys(d)).toEqual(['r2', 'r3', 'r4', 'r5', 'r6']);
    expect(Object.keys(withDraft(withDraft(d, 'r2', { promptId: 'p', text: 'again' }), 'r4', null))).toEqual(['r3', 'r5', 'r6', 'r2']);
  });
});

describe('where a phone opens', () => {
  const camp = { camp: { a: { action: 'cook', by: 'self' }, b: { action: 'tale', by: 'self' }, comboId: 'cook+tale' } } as const;
  const at = (o: Partial<Parameters<typeof stageOf>[0]>): string => stageOf({ done: false, night: undefined, pair: {}, banterRead: false, ...o });
  it('follows the documents', () => {
    expect(at({})).toBe('settle');
    expect(at({ night: {} })).toBe('settle');
    expect(at({ night: camp })).toBe('outcome');
    expect(at({ night: camp, banterRead: true })).toBe('kettle');
    expect(at({ done: true, night: camp })).toBe('kettle');
    expect(at({ done: true })).toBe('kettle');
    expect(at({ done: true, night: camp, pair: { mine: ans() } })).toBe('banked');
    expect(at({ done: true, night: camp, pair: { mine: ans(), theirs: theirs() } })).toBe('kettle');
    expect(at({ done: true, night: camp, pair: { mine: ans({ seenAt: 2 }), theirs: theirs() } })).toBe('banked');
  });
  it('waits for me only while there is something to do', () => {
    expect(kettleWaits({})).toBe(true);
    expect(kettleWaits({ theirs: theirs() })).toBe(true);
    expect(kettleWaits({ mine: ans() })).toBe(false);
  });
});
