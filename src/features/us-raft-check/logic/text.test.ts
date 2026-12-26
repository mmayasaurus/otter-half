import { describe, expect, it } from 'vitest';
import type { Draft } from '../types';
import { NOW } from './fixtures';
import { bodyOf, canTuckIn, draftFrom, emptyDraft, hasContent, insertAt, lengthFor, putBack, topicOf } from './half';
import { cut, preview, softCheck, splitItems } from './text';

describe('softCheck', () => {
  it.each(['You never call', "you're always late", 'you are never here', 'I feel like you  always win', 'You\u2019re always'])('notices %s', (t) => expect(softCheck(t)).toBe('always-never'));
  it.each(["Why don't you ask", 'why are you so loud', 'Why won\u2019t you say'])('notices %s', (t) => expect(softCheck(t)).toBe('why-you'));
  it.each(['I never know what to say', 'you and I always laugh', 'why do we do this', 'thank you. Always.', ''])('lets %s pass', (t) => expect(softCheck(t)).toBeNull());
});

describe('text helpers', () => {
  it('cuts at a word', () => {
    expect(cut('  Pancakes \n on Saturday ', 40)).toBe('Pancakes on Saturday');
    expect(cut('Pancakes on Saturday', 13)).toBe('Pancakes on…');
    expect(cut('x'.repeat(200), 120)).toHaveLength(120);
  });
  it('splits a note into list items', () => {
    expect(splitItems('bin bags, milk;; eggs\n \nstamps')).toEqual(['bin bags', 'milk', 'eggs', 'stamps']);
    expect(splitItems(Array.from({ length: 30 }, (_, i) => `i${i}`).join(','))).toHaveLength(20);
  });
  it('previews the first text there is', () => expect(preview([undefined, ' ', 'Yes'])).toBe('Yes'));
});

describe('my half', () => {
  const d = (more: Partial<Draft>): Draft => ({ ...emptyDraft('standard', NOW), ...more });
  it('can be tucked in with any one step, a given thank-you included', () => {
    expect(canTuckIn(d({}))).toBe(false);
    expect(canTuckIn(d({ body: { thanks: { id: '', text: 'not dropped yet' } } }))).toBe(false);
    expect(canTuckIn(d({ body: { thanks: { id: 'n1', text: 'soup' } } }))).toBe(true);
    expect(canTuckIn(d({ body: { ask: { currents: ['held'] } } }))).toBe(true);
    expect(canTuckIn(d({ topic: { feel: { words: ['sad'] } } }))).toBe(false);
    expect(canTuckIn(d({ topic: { love: 'a hand' } }))).toBe(true);
  });
  it('is worth resuming as soon as there are words', () => {
    expect(hasContent(undefined)).toBe(false);
    expect(hasContent(d({}))).toBe(false);
    expect(hasContent(d({ body: { thanks: { id: '', text: 'not dropped yet' } } }))).toBe(true);
    expect(hasContent(d({ topic: { feel: { words: ['sad'] } } }))).toBe(true);
  });
  it('seals only what is filled in, and never the words of a topic', () => {
    const full = d({ body: { thanks: { id: '', text: 'unsent' }, well: { q: 'Q', text: ' x ' }, week: { text: ' ' }, ask: { currents: [], line: '' }, plan: '' }, topic: { about: 'the secret', feel: { words: [], text: '' } } });
    const body = bodyOf(full);
    expect(body).toEqual({ v: 1, length: 'standard', well: { q: 'Q', text: 'x' }, hasTopic: true });
    expect(topicOf(full)).toEqual({ about: 'the secret' });
  });
  it('survives the round trip of an edit', () => {
    const body = bodyOf(d({ body: { thanks: { id: 'n1', text: 'soup' }, plan: 'Walk' }, topic: { love: 'x' } }));
    const back = draftFrom(body, { love: 'x' }, NOW, '2026-W52-1');
    expect(back).toMatchObject({ editing: '2026-W52-1', body: { thanks: { id: 'n1' }, plan: 'Walk' }, topic: { love: 'x' } });
    expect(bodyOf(back)).toEqual(body);
  });
  it('does not hide words by switching to Quick', () => {
    expect(lengthFor(d({ body: { plan: 'Walk' } }), 'quick')).toBe('standard');
    expect(lengthFor(d({ body: { week: { text: 'x' } } }), 'quick')).toBe('quick');
    expect(lengthFor(null, 'standard')).toBe('standard');
  });
  it('puts words back without pushing newer ones out', () => {
    const back = draftFrom({ v: 1, length: 'standard', plan: 'Walk', well: { text: 'old' }, thanks: { id: 'n1', text: 'soup' } }, { about: 'x' }, NOW);
    expect(putBack(undefined, back)).toBe(back);
    const now = putBack({ ...emptyDraft('quick', NOW), body: { well: { text: 'new' } } }, back);
    expect(now).toMatchObject({ length: 'standard', body: { well: { text: 'new' }, plan: 'Walk', thanks: { id: 'n1' } }, topic: { about: 'x' } });
  });
  it('drops a note in at the caret', () => {
    expect(insertAt('Late Tuesday', 'bins', 4, 500)).toBe('Late bins Tuesday');
    expect(insertAt('', 'bins', null, 500)).toBe('bins');
    expect(insertAt('abc', 'defgh', null, 6)).toBe('abc de');
  });
});
