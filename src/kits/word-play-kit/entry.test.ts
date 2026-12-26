import { describe, expect, it } from 'vitest';
import { copy, defaultToastText } from './copy';
import { cleanValue, planFeedback, typeInto } from './entry';
import type { EntryResult, FailReason, WordEntryOptions } from './types';
import type { AskState } from './vouch';

const plan = (result: EntryResult, opts: Partial<WordEntryOptions> = {}, hasPartner = true) =>
  planFeedback(result, { minLength: 3, maxLength: 5, hasPartner, partnerName: hasPartner ? 'Robin' : undefined, opts: { moduleId: 'word-demo', ...opts } });
const ok = (over: { deepFind?: boolean; word?: string } = {}): EntryResult => ({ ok: true, word: 'tide', tier: 'common', deepFind: false, ...over });
const bad = (reason: FailReason, over: object = {}): EntryResult => ({ ok: false, word: 'zzyx', canVouch: false, reason, ...over }) as EntryResult;

describe('typeInto', () => {
  it('adds letters in lowercase and ignores everything else', () => {
    expect(typeInto('ti', 'D', 8)).toEqual({ value: 'tid', bumped: false });
    for (const ch of ['1', ' ', '', 'é', 'ab', '-']) expect(typeInto('ti', ch, 8)).toEqual({ value: 'ti', bumped: false });
  });
  it('takes qu as two letters', () => {
    expect(typeInto('', 'Qu', 8).value).toBe('qu');
    expect(typeInto('abcd', 'qu', 5)).toEqual({ value: 'abcd', bumped: true });
  });
  it('bumps at the cap', () => expect(typeInto('tides', 's', 5)).toEqual({ value: 'tides', bumped: true }));
  it('cleans pasted values', () => expect(cleanValue(' Ti-DE s!', 4)).toBe('tide'));
});

describe('planFeedback', () => {
  it('accepts quietly, or with praise', () => {
    expect(plan(ok())).toEqual({ toast: null, fx: 'accept', clear: true, record: false });
    expect(plan(ok(), { praise: true }).toast).toEqual({ kind: 'nice', text: copy.toast.nice(4, 'tide'), vouch: false });
    expect(plan(ok(), { praise: true, toasts: false }).toast).toBeNull();
  });
  it('records deep finds unless told not to', () => {
    expect(plan(ok({ deepFind: true })).record).toBe(true);
    expect(plan(ok({ deepFind: true }), { recordFinds: false }).record).toBe(false);
  });
  it('maps every rejection to its toast and feel', () => {
    const table: [FailReason, string, string, string][] = [
      ['not-letters', 'rule', 'reject-rule', 'Letters only, a to z.'],
      ['too-short', 'short', 'reject-short', copy.toast.short(3, 'zzyx')],
      ['too-long', 'rule', 'reject-rule', 'At most 5 letters here.'],
      ['rule', 'rule', 'reject-rule', "That doesn't fit this puzzle."],
      ['repeat', 'repeat', 'reject-repeat', copy.toast.repeat('zzyx')],
      ['unknown', 'unknown', 'reject-unknown', 'Not in our dictionary.'],
    ];
    for (const [reason, kind, fx, text] of table) {
      expect(plan(bad(reason))).toEqual({ toast: { kind, text, vouch: false }, fx, clear: false, record: false });
      expect(plan(bad(reason), { toasts: false }).toast).toBeNull();
      expect(plan(bad(reason), { clearOn: 'always' }).clear).toBe(true);
      expect(plan(bad(reason), { clearOn: 'never' }).clear).toBe(false);
    }
    expect(plan(ok(), { clearOn: 'never' }).clear).toBe(false);
    expect(plan(ok(), { clearOn: 'always' }).clear).toBe(true);
  });
  it('offers the vouch button only with a partner and a word worth asking about', () => {
    expect(plan(bad('unknown', { canVouch: true })).toast).toEqual({ kind: 'unknown', text: copy.toast.unknown('zzyx'), vouch: true });
    expect(plan(bad('unknown', { canVouch: true }), {}, false).toast).toEqual({ kind: 'unknown', text: 'Not in our dictionary.', vouch: false });
    // Without the lexicon at hand nobody is named: the verdict may well be mine.
    expect(plan(bad('unknown', { vouch: 'asked' })).toast?.text).toBe('That one is still waiting for a verdict.');
    expect(plan(bad('unknown', { vouch: 'declined' })).toast?.text).toBe('Not in our dictionary.');
  });
  it('explains where an unknown word stands between the two of you', () => {
    const say = (ask: AskState, over: object = { canVouch: true }) => {
      const { toast } = planFeedback(bad('unknown', over), { minLength: 3, maxLength: 5, hasPartner: true, partnerName: 'Robin', ask, opts: { moduleId: 'word-demo' } });
      return [toast?.text, toast?.vouch];
    };
    const plain = ['Not in our dictionary.', false];
    expect(say({ state: 'askable' })).toEqual([copy.toast.unknown('zzyx'), true]);
    expect(say({ state: 'askable' }, { canVouch: false })).toEqual(plain);
    expect(say({ state: 'yours' }, { vouch: 'asked' })).toEqual(['Robin asked about that one. Your call.', true]);
    expect(say({ state: 'pending' }, { vouch: 'asked' })).toEqual(["Robin hasn't decided on that one yet.", false]);
    expect(say({ state: 'declined', days: 5, byMe: false })).toEqual(['Robin passed on this one for now. You can ask again in 5 days.', false]);
    expect(say({ state: 'declined', days: 1, byMe: true }, { vouch: 'declined' })).toEqual(['You passed on this one for now. You can ask again in 1 day.', false]);
    expect(say({ state: 'full' })).toEqual(['Five words are already waiting for Robin. One verdict at a time.', false]);
    expect(say({ state: 'full' }, { canVouch: false })).toEqual(plain);
    expect(say({ state: 'vouched' }, { canVouch: false })).toEqual(plain);
    expect(say({ state: 'no-partner' })).toEqual(plain);
  });
  it('keeps the lines that share a toast with a button short', () => {
    for (const w of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) expect(copy.toast.unknown(w).length).toBeLessThanOrEqual(36);
  });
  it('uses message overrides, plain or built from the word', () => {
    expect(plan(bad('rule'), { messages: { rule: 'Use the middle letter.' } }).toast?.text).toBe('Use the middle letter.');
    expect(plan(bad('repeat'), { messages: { repeat: (w) => `${w} again?` } }).toast?.text).toBe('zzyx again?');
  });
  it('judges nothing while the dictionary loads or the value is empty', () => {
    const nothing = (reason: 'not-ready' | 'empty'): EntryResult => ({ ok: false, word: null, canVouch: false, reason });
    expect(plan(nothing('not-ready'), { clearOn: 'always' })).toEqual({ toast: { kind: 'rule', text: copy.toast.notReady, vouch: false }, fx: 'bump', clear: false, record: false });
    expect(plan(nothing('empty'))).toEqual({ toast: null, fx: 'bump', clear: false, record: false });
  });
});

describe('copy', () => {
  it('gives the same word the same line', () => {
    expect(copy.toast.repeat('tide')).toBe(copy.toast.repeat('tide'));
    expect(defaultToastText('deep-find', 'snorfle', false)).toContain('SNORFLE');
  });
  it('keeps the house rules on words and exclamation marks', () => {
    const words = ['tide', 'kelp', 'otter', 'pebble', 'a', 'zz', 'raft', 'shoal', 'brine', 'gull', 'drift', 'spume'];
    const lines: string[] = [];
    const walk = (value: unknown, path: string): void => {
      if (typeof value === 'string') lines.push(`${path}: ${value}`);
      else if (typeof value === 'object' && value) for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
    };
    walk(copy, 'copy');
    for (const w of words) {
      lines.push(`copy.x: ${copy.toast.unknown(w)}`, `copy.x: ${copy.toast.repeat(w)}`, `copy.x: ${copy.toast.short(3, w)}`);
      for (const n of [3, 4, 5, 6]) lines.push(`copy.x: ${copy.toast.nice(n, w)}`);
    }
    for (const line of lines) {
      expect(line).not.toMatch(/\b(shells?|pearls?|bees?|hive|comb|honey|green|yellow|gr[ea]y)\b/i);
      if (!line.startsWith('copy.toast.vouchButton') && !line.startsWith('copy.vouch.sheetTitle')) expect(line).not.toContain('!');
    }
  });
});
