import { describe, expect, it } from 'vitest';
import type { CustomCard } from '@/kits/party-deck-kit';
import { AREA_IDS, stageName, stageOf } from './areas';
import { bottleToCard, cardArea } from './decks';
import {
  coralFromResult, coralId, discoveryKeepsakeId, fishFor, freshPieces, growthOf, hiddenSessions, reefTotals, slotsFor, visibleCoral,
} from './reef';
import type { CoralContext } from './reef';
import { resolveStep } from './rules';
import type { KyCoral } from './types';

const M = ['ann', 'bo'] as const;
const ctx: CoralContext = {
  sessionId: 's2', cardId: 'kym-0001', cardRev: 1, area: 'food', question: { reef: 'Rough-day comfort food', options: ['Noodles', 'Chips', 'Cake', 'Toast'] },
  members: M, names: ['Ann', 'Bo'], at: 2000,
};
const [aboutAnn, aboutBo] = resolveStep('me', 1, M, { answer: { opt: 'd' }, prediction: { opt: 'a' }, note: 'after nights' },
  { answer: { opt: 'other', text: 'soup' }, prediction: { opt: 'a' } }).results;

describe('coralFromResult', () => {
  it('captures labels, note, guess and whether it landed', () => {
    expect(coralFromResult(aboutAnn!, ctx, undefined)).toEqual({
      v: 1, area: 'food', family: 'me', cardId: 'kym-0001', cardRev: 1, q: 'Rough-day comfort food', subject: 'ann', sessionId: 's2', step: 1,
      at: 2000, answer: { opt: 'd', text: 'Toast' }, note: 'after nights', guess: { opt: 'a', text: 'Noodles' }, known: false,
    });
    expect(coralFromResult(aboutBo!, ctx, undefined)).toMatchObject({ subject: 'bo', answer: { opt: 'other', text: 'soup' }, known: false });
  });
  it('leaves "known" out when nobody guessed', () => {
    const [r] = resolveStep('me', 0, M, { answer: { opt: 'a' }, prediction: { opt: 'b' } }, { answer: null }).results;
    const doc = coralFromResult(r!, ctx, undefined)!;
    expect('known' in doc || 'guess' in doc).toBe(false);
  });
  const old: KyCoral = { v: 1, area: 'food', family: 'me', cardId: 'kym-0001', cardRev: 1, q: 'x', subject: 'ann', sessionId: 's1', step: 0, at: 1000, answer: { opt: 'a', text: 'Noodles' } };
  it('carries the previous answer when it is replaced', () => {
    expect(coralFromResult(aboutAnn!, ctx, old)?.prev).toEqual({ text: 'Noodles', at: 1000 });
  });
  it('writes nothing twice, nothing over a newer answer, and respects a removal in the same round', () => {
    expect(coralFromResult(aboutAnn!, ctx, { ...old, sessionId: 's2' })).toBeNull();
    expect(coralFromResult(aboutAnn!, ctx, { ...old, sessionId: 's2', removed: true, answer: undefined })).toBeNull();
    expect(coralFromResult(aboutAnn!, ctx, { ...old, sessionId: 's3', at: 3000 })).toBeNull();
    expect(coralFromResult(aboutAnn!, ctx, { ...old, removed: true, answer: undefined })?.prev).toBeUndefined();
  });
  it('keeps both tellings, in member order, signed by a bottle author if there is one', () => {
    const [r] = resolveStep('us', 0, M, { answer: { opt: 'a' } }, { answer: { opt: 'b' }, note: 'really' }).results;
    const doc = coralFromResult(r!, { ...ctx, area: 'us', question: { reef: 'q', options: 'who' }, authorId: 'bo' }, undefined)!;
    expect(doc).toMatchObject({ subject: 'us', twin: false, custom: { authorId: 'bo' }, views: { ann: { opt: 'a', text: 'Ann' }, bo: { opt: 'b', text: 'Bo', note: 'really' } } });
    const next = coralFromResult(r!, { ...ctx, sessionId: 's9', at: 9000, question: { reef: 'q', options: 'who' } }, doc)!;
    expect(next.prev).toEqual({ text: 'Ann / Bo', at: 2000 });
  });
});

const row = (id: string, c: Partial<KyCoral>) => ({ id, c: { v: 1, area: 'food', family: 'me', cardId: id, cardRev: 1, q: id, subject: 'ann', sessionId: 's1', step: 0, at: 1, ...c } as KyCoral });

describe('the reef', () => {
  const rows = [
    row('1', { known: true }), row('2', { known: false }), row('3', {}), row('4', { removed: true, known: true }),
    row('5', { family: 'us', area: 'us', twin: true }), row('6', { family: 'us', area: 'us', twin: false, sessionId: 's2', at: 5 }),
    row('7', { family: 'us', area: 'us' }),
  ];
  it('hides what went back to the sea and what would spoil a reveal', () => {
    expect(visibleCoral(rows, new Set(['s2'])).map((r) => r.id)).toEqual(['1', '2', '3', '5', '7']);
    expect(hiddenSessions(rows, new Set(['s2']), 'us')).toEqual(['s2']);
    expect(hiddenSessions(rows, new Set(['s2']), 'food')).toEqual([]);
  });
  it('totals both kinds of coral', () => {
    const t = reefTotals(visibleCoral(rows, new Set()));
    expect([t.pieces, t.inSync, t.discoveries, t.areas.food, t.areas.us, t.areas.play]).toEqual([6, 2, 2, 3, 3, 0]);
  });
  it('knows what one round added', () => {
    expect(growthOf([...rows, row('8', { sessionId: 's2', prev: { text: 'old', at: 0 } })], 's2')).toEqual({ before: { food: 4, us: 2 }, after: { food: 4, us: 3 } });
  });
  it('counts pieces from the last ten minutes', () => {
    expect(freshPieces([row('1', { at: 1000 }), row('2', { at: 400_000 })], 600_999 + 100)).toEqual({ food: 1 });
  });
  it('counts older pieces as fresh when their reveal has only just been watched', () => {
    const old = [row('1', { at: 1000 }), row('2', { at: 1000, sessionId: 's2' })];
    expect(freshPieces(old, 9_000_000, new Map([['s2', 8_900_000]]))).toEqual({ food: 1 });
    expect(freshPieces(old, 9_000_000, new Map([['s2', 1_000_000]]))).toEqual({});
  });
  it('grows in stages', () => {
    expect([0, 1, 3, 4, 8, 9, 15, 16, 24, 25, 90].map(stageOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(stageName(16)).toBe('thriving');
  });
  it('gives every area the same 24 places every time', () => {
    for (const a of AREA_IDS) {
      const slots = slotsFor(a);
      expect(slots).toHaveLength(24);
      expect(slots.every((s) => Math.abs(s.x) <= 48 && [0, 1, 2].includes(s.tint))).toBe(true);
    }
    expect(slotsFor('food')).not.toEqual(slotsFor('play'));
    expect(slotsFor('food')).toMatchInlineSnapshot(`
      [
        {
          "lean": 5,
          "size": 1.12,
          "tint": 1,
          "x": 1.8,
          "y": 0.4,
        },
        {
          "lean": 2,
          "size": 1.08,
          "tint": 2,
          "x": -6.3,
          "y": -2.4,
        },
        {
          "lean": 8,
          "size": 1.1,
          "tint": 0,
          "x": 9.1,
          "y": -3.5,
        },
        {
          "lean": -12,
          "size": 1.02,
          "tint": 0,
          "x": -14.3,
          "y": 3,
        },
        {
          "lean": 11,
          "size": 1.06,
          "tint": 0,
          "x": 16.6,
          "y": 0.9,
        },
        {
          "lean": -6,
          "size": 0.95,
          "tint": 2,
          "x": -17.9,
          "y": 1.7,
        },
        {
          "lean": 8,
          "size": 0.98,
          "tint": 2,
          "x": 21.1,
          "y": -2.4,
        },
        {
          "lean": -17,
          "size": 0.97,
          "tint": 1,
          "x": -25,
          "y": -1.7,
        },
        {
          "lean": 18,
          "size": 0.94,
          "tint": 1,
          "x": 26.1,
          "y": 0.6,
        },
        {
          "lean": -20,
          "size": 0.98,
          "tint": 0,
          "x": -22.5,
          "y": 1.7,
        },
        {
          "lean": 16,
          "size": 0.96,
          "tint": 0,
          "x": 29.5,
          "y": 0.3,
        },
        {
          "lean": -17,
          "size": 0.98,
          "tint": 1,
          "x": -30.1,
          "y": -1.9,
        },
        {
          "lean": 16,
          "size": 0.9,
          "tint": 1,
          "x": 30.2,
          "y": 5.2,
        },
        {
          "lean": -28,
          "size": 0.91,
          "tint": 2,
          "x": -29.7,
          "y": 3.9,
        },
        {
          "lean": 22,
          "size": 0.95,
          "tint": 0,
          "x": 30.6,
          "y": 4.6,
        },
        {
          "lean": -14,
          "size": 0.88,
          "tint": 1,
          "x": -29.6,
          "y": 3.4,
        },
        {
          "lean": 29,
          "size": 0.88,
          "tint": 1,
          "x": 36.8,
          "y": -0.3,
        },
        {
          "lean": -23,
          "size": 0.92,
          "tint": 2,
          "x": -34.3,
          "y": -0.4,
        },
        {
          "lean": 22,
          "size": 0.84,
          "tint": 1,
          "x": 32,
          "y": 5.8,
        },
        {
          "lean": -30,
          "size": 0.9,
          "tint": 0,
          "x": -37.7,
          "y": 1.4,
        },
        {
          "lean": 17,
          "size": 0.82,
          "tint": 1,
          "x": 33,
          "y": 5.6,
        },
        {
          "lean": -30,
          "size": 0.8,
          "tint": 0,
          "x": -38.2,
          "y": 1.2,
        },
        {
          "lean": 23,
          "size": 0.85,
          "tint": 1,
          "x": 37.8,
          "y": -0,
        },
        {
          "lean": -29,
          "size": 0.85,
          "tint": 1,
          "x": -35.9,
          "y": 4.8,
        },
      ]
    `);
  });
  it('sends fish after the last slot', () => { expect([24, 31, 32, 40, 64, 200].map(fishFor)).toEqual([0, 0, 1, 2, 5, 5]); });
});

describe('ids', () => {
  it('are fixed per answer and per discovery', () => {
    expect(coralId('ann', 'kym-0001')).toBe('ann.kym-0001');
    expect(discoveryKeepsakeId({ sessionId: 's', step: 2, subject: 'ann' }, 'ann')).toBe('kyk.s.2.a');
    expect(discoveryKeepsakeId({ sessionId: 's', step: 2, subject: 'bo' }, 'ann')).toBe('kyk.s.2.b');
    expect(discoveryKeepsakeId({ sessionId: 's', step: 2, subject: 'us' }, 'ann')).toBe('kyk.s.2.u');
  });
});

describe('bottleToCard', () => {
  const bottle = (extra: Record<string, string>, text = "The film I've rewatched most?"): CustomCard =>
    ({ id: 'b1', deckId: 'd', authorId: 'ann', text, extra, sealed: true, createdAt: 1 });
  it('takes two, three or four answers', () => {
    expect(bottleToCard(bottle({ o1: 'A', o2: 'B' })).options).toEqual(['A', 'B']);
    expect(bottleToCard(bottle({ o1: 'A', o2: 'B', o3: ' ', o4: 'D' })).options).toEqual(['A', 'B', 'D']);
    expect(bottleToCard(bottle({ o1: 'A', o2: 'B', o3: 'C', o4: 'D' })).options).toEqual(['A', 'B', 'C', 'D']);
  });
  it('makes a label out of the question and finds it a corner of the reef', () => {
    const card = bottleToCard(bottle({ o1: 'A', o2: 'B' }));
    expect([card.reef, card.area]).toEqual(["The film I've rewatched most", 'favourites']);
    expect(Array.from(bottleToCard(bottle({ o1: 'A', o2: 'B' }, 'long '.repeat(18))).reef).length).toBeLessThanOrEqual(48);
    expect(cardArea({ family: 'me', category: 'bottle', area: 'dreams' })).toBe('dreams');
    expect(cardArea({ family: 'me', category: 'food' })).toBe('food');
    expect(cardArea({ family: 'us', category: 'us' })).toBe('us');
  });
});
