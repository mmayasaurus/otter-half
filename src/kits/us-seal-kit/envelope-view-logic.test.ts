import { describe, expect, it } from 'vitest';
import { daysUntil, envelopeWords, openedDay } from './envelope-view-logic';
import type { Envelope, RevealRule } from './types';

const NOW = new Date(2026, 5, 10, 12, 0).getTime();
const c = { partner: 'Sam', me: 'Alex', now: NOW, today: '2026-06-10' };
const env = (rule: RevealRule, over: Partial<Envelope<unknown>> = {}): Envelope<unknown> => ({
  id: 'e', from: 's', to: 'a', label: 'For a grey Tuesday', rule, strength: 'courtesy', createdAt: NOW, tellSender: false, mine: false, state: 'openable', ...over,
});

describe('envelopeWords', () => {
  it('composes one label for the reader', () => {
    expect(envelopeWords(env({ type: 'reader-choice', label: 'the day went sideways' }), 'bottle', c).spoken)
      .toBe('Bottle from Sam: For a grey Tuesday. Open when the day went sideways.');
  });
  it('the author reads Sealed for, Delivered, Opened, Yours to hand over', () => {
    const rule: RevealRule = { type: 'on-day', day: '2026-06-14' };
    const words = (e: Envelope<unknown>) => { const w = envelopeWords(e, 'letter', c); return [w.who, w.rule]; };
    expect(words(env(rule, { mine: true, state: 'sealed' }))).toEqual(['Sealed for Sam', 'Opens in 4 days']);
    expect(words(env(rule, { mine: true }))).toEqual(['Delivered', '']);
    expect(words(env(rule, { mine: true, state: 'opened', openedAt: NOW - 86_400_000 }))[1]).toBe('Opened yesterday');
    expect(words(env({ type: 'author' }, { mine: true, state: 'unreleased' }))).toEqual(['Sealed for Sam', 'Yours to hand over']);
  });
  it('an announced strict envelope says who will hand it over', () => {
    expect(envelopeWords(env({ type: 'author' }, { state: 'sealed' }), 'letter', c).rule).toBe('Sam will hand this over');
  });
  it('days', () => {
    expect(openedDay(NOW, '2026-06-10')).toBe('today');
    expect(daysUntil({ type: 'on-day', day: '2026-06-14' }, '2026-06-10')).toBe(4);
    expect(daysUntil({ type: 'on-day', day: '2026-06-01' }, '2026-06-10')).toBe(0);
    expect(daysUntil({ type: 'reader-choice', label: 'x' }, '2026-06-10')).toBeUndefined();
  });
});
