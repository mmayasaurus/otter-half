import { describe, expect, it } from 'vitest';
import { formatTime } from '@/core/ui';
import type { UsRef } from '@/kits/us-common-kit';
import { SealError } from './errors';
import {
  boxEnvelopes, canOpen, checkEnvelopeSizes, cleanChoiceLabel, cleanLabel, dayGap, dayLabel, defaultTellSender, describeRule,
  nextOpeningDelay, normaliseRule, viewEnvelope, type EnvelopeEntry, type ViewCtx,
} from './envelope-logic';
import type { Envelope, EnvelopeDoc, RevealRule } from './types';

type Body = { text: string };
const REF: UsRef = { module: 'us-calendar', kind: 'event', id: 'e1', title: 'the big move' };
const local = (y: number, m: number, d: number, h = 0, mi = 0): number => new Date(y, m - 1, d, h, mi).getTime();
const NOW = local(2026, 12, 25, 10, 0);
const TODAY = '2026-12-25';

function env(rule: RevealRule, over: Partial<Envelope<unknown>> = {}): Envelope<unknown> {
  return { id: 'e', from: 'a', to: 'b', label: 'L', rule, strength: rule.type === 'author' ? 'strict' : 'courtesy',
    createdAt: 1, tellSender: true, mine: false, state: 'sealed', ...over };
}
const code = (fn: () => unknown): string | undefined => {
  try { fn(); } catch (e) { return e instanceof SealError ? e.code : 'other'; }
  return undefined;
};

describe('canOpen', () => {
  it('at: on both sides of the boundary', () => {
    expect(canOpen(env({ type: 'at', when: NOW + 1 }), NOW, TODAY)).toBe(false);
    expect(canOpen(env({ type: 'at', when: NOW }), NOW, TODAY)).toBe(true);
    expect(canOpen(env({ type: 'at', when: NOW - 1 }), NOW, TODAY)).toBe(true);
  });
  it('on-day: the reader local day, and a late reader still gets it', () => {
    expect(canOpen(env({ type: 'on-day', day: '2026-12-26' }), NOW, TODAY)).toBe(false);
    expect(canOpen(env({ type: 'on-day', day: '2026-12-25' }), NOW, TODAY)).toBe(true);
    expect(canOpen(env({ type: 'on-day', day: '2026-02-14' }), NOW, TODAY)).toBe(true);
    expect(canOpen(env({ type: 'on-day', day: '2027-01-01' }), NOW, '2026-12-31')).toBe(false); // year boundary
    expect(canOpen(env({ type: 'on-day', day: '2027-01-01' }), NOW, '2027-01-01')).toBe(true);
  });
  it('reader-choice: always', () => {
    expect(canOpen(env({ type: 'reader-choice', label: "you can't sleep" }), 0, '1970-01-01')).toBe(true);
  });
  it('after: needs a done marker, and a lookup function', () => {
    const e = env({ type: 'after', ref: REF });
    expect(canOpen(e, NOW, TODAY)).toBe(false);
    expect(canOpen(e, NOW, TODAY, () => undefined)).toBe(false);
    expect(canOpen(e, NOW, TODAY, (r) => (r.id === 'e1' ? 5 : undefined))).toBe(true);
  });
  it('author: only after release', () => {
    expect(canOpen(env({ type: 'author' }), NOW, TODAY)).toBe(false);
    expect(canOpen(env({ type: 'author' }, { releasedAt: 7 }), NOW, TODAY)).toBe(true);
  });
  it('both-in is never an envelope rule', () => {
    expect(canOpen(env({ type: 'both-in' }), NOW, TODAY)).toBe(false);
  });
});

describe('describeRule', () => {
  const base = { now: NOW, today: TODAY, authorName: 'Sam', readerName: 'Robin' };
  const reader = (rule: RevealRule, openable = false) => describeRule(rule, { ...base, side: 'reader', openable });
  const author = (rule: RevealRule, openable = false) => describeRule(rule, { ...base, side: 'author', openable });

  it('at: clock within 24 h, tomorrow, in n days, then the date', () => {
    expect(reader({ type: 'at', when: local(2026, 12, 25, 19, 5) })).toBe(`Opens at ${formatTime(local(2026, 12, 25, 19, 5))}`);
    expect(reader({ type: 'at', when: local(2026, 12, 26, 9, 0) })).toBe(`Opens at ${formatTime(local(2026, 12, 26, 9, 0))}`); // 23 h away
    expect(reader({ type: 'at', when: local(2026, 12, 26, 20, 0) })).toBe('Opens tomorrow'); // 34 h away
    expect(reader({ type: 'at', when: local(2026, 12, 28, 8, 0) })).toBe('Opens in 3 days');
    expect(reader({ type: 'at', when: local(2027, 1, 1, 8, 0) })).toBe('Opens in 7 days');
    expect(reader({ type: 'at', when: local(2027, 1, 2, 8, 0) })).toBe('Opens 2 Jan 2027');
    expect(reader({ type: 'at', when: local(2027, 2, 14, 8, 0) })).toBe('Opens 14 Feb 2027');
    expect(describeRule({ type: 'at', when: local(2026, 3, 9, 8, 0) },
      { ...base, now: local(2026, 1, 1), today: '2026-01-01', side: 'reader', openable: false })).toBe('Opens 9 Mar');
    expect(reader({ type: 'at', when: NOW - 5 }, true)).toBe('Ready to open');
    expect(author({ type: 'at', when: local(2027, 2, 14, 8, 0) })).toBe('Opens 14 Feb 2027');
    expect(author({ type: 'at', when: NOW - 5 }, true)).toBe('Delivered');
  });
  it('on-day: the same day wording, never a clock time', () => {
    expect(reader({ type: 'on-day', day: '2026-12-26' })).toBe('Opens tomorrow');
    expect(reader({ type: 'on-day', day: '2026-12-27' })).toBe('Opens in 2 days');
    expect(reader({ type: 'on-day', day: '2027-01-01' })).toBe('Opens in 7 days');
    expect(reader({ type: 'on-day', day: '2027-02-14' })).toBe('Opens 14 Feb 2027');
    expect(reader({ type: 'on-day', day: '2026-12-25' }, true)).toBe('Ready to open');
    expect(author({ type: 'on-day', day: '2027-02-14' })).toBe('Opens 14 Feb 2027');
    expect(author({ type: 'on-day', day: '2026-12-25' }, true)).toBe('Delivered');
  });
  it('reader-choice', () => {
    const rule: RevealRule = { type: 'reader-choice', label: 'the day went sideways' };
    expect(reader(rule, true)).toBe('Open when the day went sideways');
    expect(author(rule, true)).toBe('For when the day went sideways');
  });
  it('after', () => {
    const rule: RevealRule = { type: 'after', ref: REF };
    expect(reader(rule)).toBe('Opens after the big move');
    expect(reader(rule, true)).toBe('Ready to open');
    expect(author(rule)).toBe('Opens after the big move');
    expect(author(rule, true)).toBe('Delivered');
  });
  it('author', () => {
    const rule: RevealRule = { type: 'author' };
    expect(reader(rule)).toBe('Sam will hand this over');
    expect(reader(rule, true)).toBe('Ready to open');
    expect(author(rule)).toBe('Yours to hand over');
    expect(author(rule, true)).toBe('Handed over');
  });
  it('day helpers', () => {
    expect(dayGap('2026-12-25', '2027-01-01')).toBe(7);
    expect(dayGap('2028-02-28', '2028-03-01')).toBe(2); // leap year
    expect(dayLabel('2026-02-14', '2026-01-01')).toBe('14 Feb');
    expect(dayLabel('2027-02-04', '2026-01-01')).toBe('4 Feb 2027');
  });
});

describe('validation', () => {
  it('strict needs the author rule and the author rule needs strict', () => {
    expect(code(() => normaliseRule({ type: 'author' }, 'courtesy'))).toBe('bad-rule');
    expect(code(() => normaliseRule({ type: 'at', when: 5 }, 'strict'))).toBe('bad-rule');
    expect(normaliseRule({ type: 'author' }, 'strict')).toEqual({ type: 'author' });
    expect(code(() => normaliseRule({ type: 'both-in' }, 'courtesy'))).toBe('bad-rule');
  });
  it('checks each rule shape', () => {
    expect(code(() => normaliseRule({ type: 'at', when: Number.NaN }, 'courtesy'))).toBe('bad-rule');
    expect(code(() => normaliseRule({ type: 'on-day', day: '14 Feb' }, 'courtesy'))).toBe('bad-rule');
    expect(normaliseRule({ type: 'on-day', day: '2027-02-14' }, 'courtesy')).toEqual({ type: 'on-day', day: '2027-02-14' });
    expect(code(() => normaliseRule({ type: 'reader-choice', label: '  ' }, 'courtesy'))).toBe('bad-rule');
    expect(code(() => normaliseRule({ type: 'reader-choice', label: 'x'.repeat(81) }, 'courtesy'))).toBe('bad-rule');
    expect(code(() => normaliseRule({ type: 'after', ref: {} as UsRef }, 'courtesy'))).toBe('bad-rule');
    expect(normaliseRule({ type: 'after', ref: REF }, 'courtesy')).toEqual({ type: 'after', ref: REF });
  });
  it('strips a leading "open when" from reader-choice labels', () => {
    expect(cleanChoiceLabel("Open when you can't sleep")).toBe("you can't sleep");
    expect(cleanChoiceLabel('  OPEN  WHEN: it rains ')).toBe('it rains');
    expect(cleanChoiceLabel('opening night')).toBe('opening night');
    expect(normaliseRule({ type: 'reader-choice', label: 'open when you miss me' }, 'courtesy')).toEqual({ type: 'reader-choice', label: 'you miss me' });
  });
  it('labels are 1–60 chars; bodies ≤ 48 KB; meta ≤ 1 KB', () => {
    expect(cleanLabel('  For a grey Tuesday ')).toBe('For a grey Tuesday');
    expect(code(() => cleanLabel(''))).toBe('bad-rule');
    expect(code(() => cleanLabel('x'.repeat(61)))).toBe('bad-rule');
    expect(code(() => checkEnvelopeSizes({ t: 'x'.repeat(49 * 1024) }, undefined))).toBe('too-big');
    expect(code(() => checkEnvelopeSizes({ t: 'ok' }, { big: 'x'.repeat(1100) }))).toBe('too-big');
    expect(code(() => checkEnvelopeSizes({ t: 'ok' }, { eventId: 'e1' }))).toBeUndefined();
  });
  it('the "let them know" default is off only for reader-choice', () => {
    expect(defaultTellSender({ type: 'reader-choice', label: 'x' })).toBe(false);
    for (const r of [{ type: 'at', when: 1 }, { type: 'on-day', day: '2026-01-01' }, { type: 'after', ref: REF }, { type: 'author' }] as RevealRule[]) {
      expect(defaultTellSender(r)).toBe(true);
    }
  });
});

describe('viewer state and boxes', () => {
  let seq = 0;
  function doc(over: Partial<EnvelopeDoc<Body>> = {}): EnvelopeDoc<Body> {
    seq += 1;
    return { v: 1, kind: 'envelope', sealed: true, from: 'a', to: 'b', label: `L${seq}`, rule: { type: 'reader-choice', label: 'x' },
      strength: 'courtesy', body: { text: 'secret words' }, createdAt: seq, ...over };
  }
  const asA: ViewCtx = { me: 'a', partner: 'b', now: NOW, today: TODAY };
  const asB: ViewCtx = { me: 'b', partner: 'a', now: NOW, today: TODAY };

  it('reader: sealed → openable → opened; the body only after opening', () => {
    const sealed = viewEnvelope({ id: 'e1', main: doc({ rule: { type: 'at', when: NOW + 60_000 } }) }, asB)!;
    expect(sealed.envelope).toMatchObject({ state: 'sealed', mine: false, to: 'b', from: 'a', tellSender: true });
    expect(sealed.envelope.body).toBeUndefined();
    const later = viewEnvelope({ id: 'e1', main: doc({ rule: { type: 'at', when: NOW + 60_000 } }) }, { ...asB, now: NOW + 60_000 })!;
    expect(later.envelope.state).toBe('openable');
    expect(later.envelope.body).toBeUndefined();
    const told = viewEnvelope({ id: 'e1', main: doc({ openedAt: NOW + 5 }) }, asB)!;
    expect(told.envelope).toMatchObject({ state: 'opened', openedAt: NOW + 5, tellSender: true, body: { text: 'secret words' } });
  });

  it('a private open: the reader has it opened, the author still sees "Delivered"', () => {
    const entry: EnvelopeEntry<Body> = { id: 'e1', main: doc(), stamp: { v: 1, kind: 'open-stamp', envelopeId: 'e1', openedAt: NOW + 9 } };
    const forB = viewEnvelope(entry, asB)!;
    expect(forB.envelope).toMatchObject({ state: 'opened', openedAt: NOW + 9, tellSender: false, body: { text: 'secret words' } });
    // the author's phone never receives the stamp
    const forA = viewEnvelope({ id: 'e1', main: entry.main! }, asA)!;
    expect(forA.envelope.state).toBe('openable');
    expect(forA.envelope.openedAt).toBeUndefined();
    expect(forA.envelope.body).toEqual({ text: 'secret words' }); // the author always has the body
  });

  it('author states: unreleased, sealed, openable ("Delivered"), opened', () => {
    const strictDoc = doc({ rule: { type: 'author' }, strength: 'strict' });
    expect(viewEnvelope({ id: 's', strict: strictDoc }, asA)!.envelope).toMatchObject({ state: 'unreleased', mine: true, body: { text: 'secret words' } });
    expect(viewEnvelope({ id: 's', strict: strictDoc, main: { ...strictDoc, body: undefined } }, asA)!.envelope.state).toBe('unreleased');
    expect(viewEnvelope({ id: 's', main: { ...strictDoc, releasedAt: 5 } }, asA)!.envelope).toMatchObject({ state: 'openable', releasedAt: 5 });
    expect(viewEnvelope({ id: 'c', main: doc({ rule: { type: 'on-day', day: '2027-01-01' } }) }, asA)!.envelope.state).toBe('sealed');
    expect(viewEnvelope({ id: 'c', main: doc({ openedAt: 77 }) }, asA)!.envelope).toMatchObject({ state: 'opened', openedAt: 77, tellSender: true });
  });

  it('strict: invisible to the reader unless announced or released; announced shows no body', () => {
    const strictDoc = doc({ rule: { type: 'author' }, strength: 'strict' });
    expect(viewEnvelope({ id: 's' }, asB)).toBeUndefined();
    const stub = viewEnvelope({ id: 's', main: { ...strictDoc, body: undefined, announce: true } }, asB)!;
    expect(stub.envelope.state).toBe('sealed');
    expect(stub.envelope.body).toBeUndefined();
    const released = viewEnvelope({ id: 's', main: { ...strictDoc, releasedAt: 9 } }, asB)!;
    expect(released.envelope.state).toBe('openable');
    expect(released.envelope.body).toBeUndefined(); // still not until they open it
  });

  it("resolves to: 'partner' once the partner exists", () => {
    const main = doc({ to: 'partner' });
    expect(viewEnvelope({ id: 'e', main }, { ...asA, partner: null })!.envelope.to).toBe('partner');
    expect(viewEnvelope({ id: 'e', main }, asA)!.envelope.to).toBe('b');
    expect(viewEnvelope({ id: 'e', main }, asB)!.envelope).toMatchObject({ to: 'b', mine: false });
  });

  it('deleted envelopes never appear', () => {
    expect(viewEnvelope({ id: 'e', main: doc({ deletedAt: 5, body: undefined }) }, asB)).toBeUndefined();
    expect(viewEnvelope({ id: 'e', main: doc({ deletedAt: 5 }) }, asA)).toBeUndefined();
    expect(boxEnvelopes([{ id: 'e', main: doc({ deletedAt: 5 }) }], asB)).toEqual([]);
  });

  it('an after rule opens through a done marker', () => {
    const main = doc({ rule: { type: 'after', ref: REF } });
    expect(viewEnvelope({ id: 'e', main }, asB)!.envelope.state).toBe('sealed');
    expect(viewEnvelope({ id: 'e', main }, { ...asB, doneAt: () => 123 })!.envelope.state).toBe('openable');
  });

  it('inbox: membership and order', () => {
    const entries: EnvelopeEntry<Body>[] = [
      { id: 'choiceOld', main: doc({ createdAt: 10 }) },
      { id: 'choiceNew', main: doc({ createdAt: 50 }) },
      { id: 'atSoon', main: doc({ createdAt: 20, rule: { type: 'at', when: NOW + 1000 } }) },
      { id: 'daySooner', main: doc({ createdAt: 21, rule: { type: 'on-day', day: '2026-12-01' } }) }, // openable since 1 Dec
      { id: 'atLater', main: doc({ createdAt: 22, rule: { type: 'at', when: NOW + 90 * 86_400_000 } }) },
      { id: 'dayFar', main: doc({ createdAt: 23, rule: { type: 'on-day', day: '2027-06-01' } }) },
      { id: 'afterWait', main: doc({ createdAt: 30, rule: { type: 'after', ref: REF } }) },
      { id: 'strictStub', main: doc({ createdAt: 31, rule: { type: 'author' }, strength: 'strict', body: undefined }) },
      { id: 'hidden', main: doc({ createdAt: 40, rule: { type: 'at', when: NOW + 5000 }, hideUntilOpenable: true }) },
      { id: 'hiddenButOpen', main: doc({ createdAt: 41, rule: { type: 'at', when: NOW - 5000 }, hideUntilOpenable: true }) },
      { id: 'opened', main: doc({ createdAt: 42, openedAt: NOW - 3 }) },
      { id: 'openedPrivately', main: doc({ createdAt: 43 }), stamp: { v: 1, kind: 'open-stamp', envelopeId: 'openedPrivately', openedAt: NOW - 1 } },
      { id: 'mineSent', main: doc({ createdAt: 44, from: 'b', to: 'a' }) },
      { id: 'unannouncedStrict' }, // B never receives anything for it
    ];
    const inbox = boxEnvelopes(entries, asB, 'inbox').map((e) => e.id);
    expect(inbox).toEqual([
      // openable, most recently openable first (reader-choice counts from when it was sealed)
      'hiddenButOpen', 'daySooner', 'choiceNew', 'choiceOld',
      // then sealed with a date, soonest first
      'atSoon', 'atLater', 'dayFar',
      // then the rest, newest first
      'strictStub', 'afterWait',
    ]);
    expect(boxEnvelopes(entries, asB, 'opened').map((e) => e.id)).toEqual(['openedPrivately', 'opened']);
    expect(boxEnvelopes(entries, asB, 'sent').map((e) => e.id)).toEqual(['mineSent']);
    const all = boxEnvelopes(entries, asB).map((e) => e.id);
    expect(all).not.toContain('hidden');
    expect(all).not.toContain('unannouncedStrict');
    expect(all.slice(0, 2)).toEqual(['choiceNew', 'mineSent']); // newest first, whichever side sealed it
    expect(all).toHaveLength(12);
  });

  it('nextOpeningDelay: the soonest future `at`, capped, nothing for other rules', () => {
    const at = (id: string, when: number): EnvelopeEntry<Body> => ({ id, main: doc({ rule: { type: 'at', when } }) });
    expect(nextOpeningDelay([at('a', NOW + 9000), at('b', NOW + 4000), at('past', NOW - 1)], NOW)).toBe(4020);
    expect(nextOpeningDelay([at('far', NOW + 90 * 86_400_000)], NOW)).toBe(12 * 3_600_000);
    expect(nextOpeningDelay([{ id: 'x', main: doc() }, { id: 'none' }], NOW)).toBeUndefined();
  });

  it('sent: everything I authored, including unreleased strict ones, newest first', () => {
    const strictDoc = doc({ createdAt: 99, rule: { type: 'author' }, strength: 'strict' });
    const entries: EnvelopeEntry<Body>[] = [
      { id: 'old', main: doc({ createdAt: 5 }) },
      { id: 'secret', strict: strictDoc },
      { id: 'hiddenForThem', main: doc({ createdAt: 50, rule: { type: 'at', when: NOW + 5000 }, hideUntilOpenable: true }) },
      { id: 'theirs', main: doc({ createdAt: 60, from: 'b', to: 'a' }) },
    ];
    expect(boxEnvelopes(entries, asA, 'sent').map((e) => e.id)).toEqual(['secret', 'hiddenForThem', 'old']);
    expect(boxEnvelopes(entries, asA, 'inbox').map((e) => e.id)).toEqual(['theirs']);
  });
});
