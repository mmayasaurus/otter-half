import { describe, expect, it } from 'vitest';
import type { Card, LintOpts } from '../types';
import { lintDeck } from './lint';

type C = Card<{ text: string }>;
const ok = (n: number, text: string, extra: Partial<C> = {}): C => ({ id: `tt-${String(n).padStart(4, '0')}`, depth: 1, heat: 0,
  category: 'x', mood: ['cozy'], minutes: 1, text, ...extra });
const one = (extra: Partial<C>, opts?: LintOpts<{ text: string }>, text = 'Which quiet corner would you choose?') =>
  lintDeck([ok(1, text, extra)], opts).map((i) => `${i.rule}:${i.level}`);
const text = (t: string, opts?: LintOpts<{ text: string }>, extra: Partial<C> = {}) => one(extra, opts, t);

describe('lintDeck', () => {
  it('is silent on a clean deck', () => {
    expect(lintDeck([ok(1, 'Which quiet corner would you choose?'), ok(2, 'Name a soup that deserves a parade.')])).toEqual([]);
  });
  it('ids', () => {
    expect(lintDeck([ok(1, 'One lovely thing here.'), ok(1, 'Another daft question there.')]).map((i) => i.rule)).toEqual(['dup-id']);
    for (const id of ['TT-0001', 't-0001', 'tt-1', 'btl_abc', 'wild-0001', 'btl-0001']) expect(one({ id })).toEqual(['bad-id:error']);
  });
  it('tags', () => {
    expect(one({ depth: 5 as never })).toEqual(['missing-tag:error']);
    expect(one({ heat: 4 as never, topics: ['intimacy'] })).toEqual(['missing-tag:error']);
    expect(one({ category: undefined, mood: undefined, minutes: undefined })).toEqual(Array(3).fill('missing-tag:warn'));
    expect(one({ category: undefined, mood: [], minutes: undefined }, { require: ['category', 'mood', 'minutes'] })).toEqual(Array(3).fill('missing-tag:error'));
    expect(one({ mood: ['cozy', 'silly', 'dreamy'] })).toEqual(['missing-tag:warn']);
    expect(one({}, { categories: ['y'] })).toEqual(['unknown-category:error']);
  });
  it('text shape', () => {
    expect(text('  ')).toEqual(['empty-text:error']);
    expect(lintDeck([{ id: 'tt-0001', depth: 1, heat: 0, category: 'x', mood: ['cozy'], minutes: 1 } as unknown as C])[0].rule).toBe('empty-text');
    for (const t of [' Leading space here.', 'Double  space here.', 'Line\nbreak here.']) expect(text(t)).toEqual(['whitespace:error']);
    expect(text('x'.repeat(121))).toEqual(['too-long:error']);
    expect(text('🦦'.repeat(120))).toEqual([]);
    expect(text('x'.repeat(140), { trivia: true })).toEqual([]);
    expect(text('x'.repeat(31), { maxLen: 30 })).toEqual(['too-long:error']);
    expect(one({ followUps: ['a', 'b', 'c'] })).toEqual(['follow-ups:error']);
    expect(one({ followUps: ['x'.repeat(81)] })).toEqual(['follow-ups:error']);
    expect(lintDeck([{ ...ok(1, ''), a: 'Tea' } as C & { a: string }], { textOf: (c) => (c as unknown as { a: string }).a })).toEqual([]);
  });
  it('heat', () => {
    expect(one({ heat: 1 }, { maxHeat: 0 })).toEqual(['heat-pack:error']);
    expect(one({ heat: 2 })).toEqual(['intimacy-tag:error']);
    expect(one({ heat: 2, topics: ['intimacy'] })).toEqual([]);
  });
  it('words about people', () => {
    expect(text('Would your fiancée agree with that?')).toEqual(['gendered:error']);
    expect(text('What would he say about it?')).toEqual(['gendered:error']);
    expect(text('In 1911, what did she discover?', { trivia: true })).toEqual([]);
    expect(text('Which king forgot his wife at sea?', { trivia: true })).toEqual(['gendered:error']);
    expect(text('There is a theme here, hershey aside.')).toEqual([]);
    for (const t of ['How compatible are you two?', 'Name your love language.', 'What would a normal couple do?']) expect(text(t)).toEqual(['banned-phrase:error']);
  });
  it('sensitive topics', () => {
    expect(text('What was the best wine you ever spilled?')).toEqual(['untagged-topic:warn']);
    expect(text('What was the best wine you ever spilled?', {}, { topics: ['alcohol'] })).toEqual([]);
    expect(text('Which exercise do you secretly enjoy?')).toEqual([]);
    expect(text('Why do we argue about blankets?', {}, { topics: ['conflict'] })).toEqual(['why-sensitive:warn']);
  });
  it('time in trivia', () => {
    expect(text('Which country is currently the largest?', { trivia: true })).toEqual(['time-sensitive:error']);
    expect(text('Which bridge still stands in the old town?', { trivia: true })).toEqual(['time-sensitive:warn']);
    expect(text('Which country is currently the largest?')).toEqual([]);
  });
  it('openings', () => {
    const words = 'amber basil cedar dune ember fern grove heron iris jade kelp lark moss north olive pearl quartz reed sage thyme umber violet willow yarrow zinc'.split(' ');
    const deck = (same: number) => words.map((w, i) => ok(i + 1, i < same ? `What is your ${w} ${i} ${w}ish?` : `${w} ${w}er ${i} ${w}est`));
    expect(lintDeck(deck(3))).toEqual([]);
    const issues = lintDeck(deck(4));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ cardId: 'tt-0001', rule: 'stem-quota', level: 'error' });
    expect(issues[0].detail).toContain('what is your');
    expect(issues[0].detail).toContain('4');
    expect(lintDeck(deck(4).slice(0, 24))).toEqual([]);
  });
  it('near duplicates, once per pair, on the later card', () => {
    const issues = lintDeck([ok(1, 'Name your favourite winter soup recipe.'), ok(2, 'name your favourite winter soup recipe!'),
      ok(3, 'Favourite winter hat, in three words: go.'), ok(4, 'Name a hat.'), ok(5, 'Name the hat.')]);
    expect(issues.map((i) => [i.cardId, i.rule])).toEqual([['tt-0002', 'near-dup']]);
    expect(lintDeck([ok(1, 'Describe your perfect lazy Sunday morning together.'), ok(2, 'Describe a perfect, lazy Sunday morning.')])
      .map((i) => i.cardId)).toEqual(['tt-0002']);
  });
  it('lints 1,500 cards quickly', () => {
    const w = 'river lantern button cinema pepper garden window violin ladder marble saddle ticket anchor copper island velvet'.split(' ');
    const deck = Array.from({ length: 1500 }, (_, i) => ok(i + 1, `${w[i % 16]}${i} ${w[(i * 7) % 16]} ${w[(i >> 4) % 16]} would you ${w[(i >> 2) % 16]} the ${w[(i * 3) % 16]}?`));
    // The machine is shared, so the best of a few runs counts.
    const times = Array.from({ length: 4 }, () => { const t = performance.now(); lintDeck(deck); return performance.now() - t; });
    expect(Math.min(...times)).toBeLessThan(500);
  });
});
