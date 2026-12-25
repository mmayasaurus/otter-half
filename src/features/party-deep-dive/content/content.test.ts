import { describe, expect, it } from 'vitest';
import { lintDeck, type Card, type Depth, type Topic } from '@/kits/party-deck-kit';
import { CORE, DIVE, SPLASH, SWIM, WADE } from './core';
import { FOLLOW_UPS } from './followups';
import { DIVE_NOTES } from './notes';
import { CATEGORIES, LENSES, type Category, type DiveCard } from './rows';
import { WARM } from './warm.warm';

const TOPICS: Topic[] = ['family', 'loss', 'money', 'body', 'kids', 'faith', 'exes', 'health', 'alcohol', 'work', 'conflict', 'intimacy'];
const QUOTAS: Record<Category, [number, number, number, number]> = {
  food: [12, 8, 3, 0], home: [10, 8, 6, 4], away: [10, 9, 5, 2], 'growing-up': [6, 10, 10, 9],
  'work-and-craft': [6, 7, 8, 7], people: [6, 8, 9, 9], 'rest-and-body': [8, 7, 7, 7], making: [10, 8, 5, 2],
  'money-and-stuff': [6, 6, 6, 6], someday: [6, 8, 10, 12], us: [6, 7, 11, 18], 'inner-weather': [4, 4, 10, 14],
};
const FILES: [string, Card<DiveCard>[], Depth][] = [['splash', SPLASH, 1], ['wade', WADE, 2], ['swim', SWIM, 3], ['dive', DIVE, 4]];
const lint = (cards: Card<DiveCard>[], maxHeat: 1 | 2) =>
  lintDeck(cards, { maxHeat, categories: [...CATEGORIES], require: ['category', 'mood', 'minutes'] });

describe('core cards', () => {
  it.each(FILES)('%s passes the deck lint with nothing to report', (_name, cards) => {
    expect(lint(cards, 1)).toEqual([]);
  });
  it('the deck as a whole passes too (stems and near-duplicates across depths)', () => {
    expect(lint([...CORE, ...WARM], 2)).toEqual([]);
  });
  it.each(FILES)('%s has 90 cards with ids in its own range, and meets the category quotas', (_name, cards, depth) => {
    expect(cards.map((c) => c.id)).toEqual(Array.from({ length: 90 }, (_, i) => `dd-${depth}${String(i + 1).padStart(3, '0')}`));
    expect(cards.every((c) => c.depth === depth)).toBe(true);
    for (const cat of CATEGORIES) {
      expect([cat, cards.filter((c) => c.category === cat).length]).toEqual([cat, QUOTAS[cat][depth - 1]]);
    }
  });
  it('spreads the lenses', () => {
    for (const lens of LENSES) {
      const n = CORE.filter((c) => c.lens === lens).length;
      expect(n, lens).toBeGreaterThanOrEqual(40);
      expect(n, lens).toBeLessThanOrEqual(65);
    }
    const share = (lens: string, cards: Card<DiveCard>[]) => cards.filter((c) => c.lens === lens).length;
    expect(share('hypothetical', [...SPLASH, ...WADE])).toBeGreaterThan(share('hypothetical', [...SWIM, ...DIVE]));
    for (const lens of ['me', 'us']) expect(share(lens, [...SWIM, ...DIVE])).toBeGreaterThan(share(lens, [...SPLASH, ...WADE]));
  });
  it('keeps flirty cards to 15%', () => {
    expect(CORE.filter((c) => c.heat === 1).length).toBeLessThanOrEqual(CORE.length * 0.15);
  });
  it('tags money cards, and times each depth as written', () => {
    expect(CORE.filter((c) => c.category === 'money-and-stuff').every((c) => c.topics?.includes('money'))).toBe(true);
    expect(SPLASH.every((c) => c.minutes === 1) && WADE.every((c) => c.minutes === 3)).toBe(true);
    expect(SWIM.every((c) => c.minutes === 3 || c.minutes === 10) && DIVE.every((c) => c.minutes === 10)).toBe(true);
  });
  it('any three fences leave at least 60 cards at every depth', () => {
    for (const [name, cards] of FILES) {
      for (const t of TOPICS) expect(cards.filter((c) => c.topics?.includes(t)).length, `${name} ${t}`).toBeLessThanOrEqual(12);
      for (let i = 0; i < TOPICS.length; i++) for (let j = i + 1; j < TOPICS.length; j++) for (let k = j + 1; k < TOPICS.length; k++) {
        const shut = [TOPICS[i], TOPICS[j], TOPICS[k]];
        expect(cards.filter((c) => !c.topics?.some((t) => shut.includes(t))).length).toBeGreaterThanOrEqual(60);
      }
    }
  });
});

describe('Warm Water', () => {
  it('passes the lint, is all heat 2 and always fenced by intimacy', () => {
    expect(lint(WARM, 2)).toEqual([]);
    expect(WARM.map((c) => c.id)).toEqual(Array.from({ length: 40 }, (_, i) => `dd-9${String(i + 1).padStart(3, '0')}`));
    expect(WARM.every((c) => c.heat === 2 && c.topics?.includes('intimacy'))).toBe(true);
    expect([1, 2, 3, 4].map((d) => WARM.filter((c) => c.depth === d).length)).toEqual([8, 12, 12, 8]);
  });
});

describe('small print', () => {
  it('follow-ups and notes fit on a line, and there are enough of them', () => {
    expect(FOLLOW_UPS.light).toHaveLength(8);
    expect(FOLLOW_UPS.deep).toHaveLength(8);
    expect(DIVE_NOTES).toHaveLength(3);
    const own = [...CORE, ...WARM].flatMap((c) => { expect(c.followUps?.length ?? 0).toBeLessThanOrEqual(1); return c.followUps ?? []; });
    for (const line of [...FOLLOW_UPS.light, ...FOLLOW_UPS.deep, ...own]) expect(line.length, line).toBeLessThanOrEqual(60);
  });
  it('keeps the words this module never uses out of every card and line', () => {
    const banned = /\b(compatibility|score|fail|lose|wrong|streak|refused|overdue|should|must)\b/i;
    for (const line of [...CORE, ...WARM].map((c) => c.text).concat(FOLLOW_UPS.light, FOLLOW_UPS.deep, DIVE_NOTES)) {
      expect(line).not.toMatch(banned);
    }
  });
});
