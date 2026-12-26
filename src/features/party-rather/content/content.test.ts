import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { toneOf } from '../logic/arc';
import type { Tone } from '../logic/types';
import { CATEGORIES } from './card';
import type { DilemmaCard } from './card';
import { cards as silly } from './dilemmas.silly';
import { cards as cozy } from './dilemmas.cozy';
import { cards as thorny } from './dilemmas.thorny';
import { cards as whatif } from './dilemmas.whatif';
import { ALL_MATCHED, FOLLOW_UPS, NO_SPLITS, OPENERS, openerFor } from './followups';
import { POOLS } from './pools';

const PACKS: Record<Tone, { cards: DilemmaCard[]; count: number; depth: [number, number] }> = {
  silly: { cards: silly, count: 90, depth: [1, 1] },
  cozy: { cards: cozy, count: 75, depth: [1, 2] },
  thorny: { cards: thorny, count: 60, depth: [2, 3] },
  whatif: { cards: whatif, count: 75, depth: [1, 2] },
};
const ALL = Object.values(PACKS).flatMap((p) => p.cards);
const len = (s: string): number => Array.from(s).length;
const textOf = (c: DilemmaCard): string => [c.lead, c.a, c.b].filter(Boolean).join(' ');
/** Overview section 8, as whole words. */
const BANNED = /\b(compatib\w*|fail\w*|lose[srn]?|losing|wrong\w*|streaks?|refused|overdue|should|must|soulmates?|love languages?|normal couples?|liars?|truth-tellers?|would you rather|score)\b|%/i;
const DRINK = /\b(wines?|beers?|ales?|gin|rum|vodka|whisk(e)?y|cocktails?|champagne|cider|prosecco|sangria|mulled|liqueur|pub|bar|tipsy|drunk)\b/i;

describe.each(Object.entries(PACKS))('dilemmas: %s', (tone, { cards, count, depth }) => {
  it('passes the deck kit lint without a single issue', () => {
    expect(lintDeck(cards, { textOf, maxLen: 122, maxHeat: 1, categories: [...CATEGORIES], require: ['category', 'mood', 'minutes'] })).toEqual([]);
  });
  it('has the authored size, depths and pack ids', () => {
    expect(cards).toHaveLength(count);
    for (const c of cards) {
      expect(c.depth, c.id).toBeGreaterThanOrEqual(depth[0]);
      expect(c.depth, c.id).toBeLessThanOrEqual(depth[1]);
      expect(toneOf(c.id), c.id).toBe(tone);
    }
  });
  it('spreads its categories', () => {
    for (const cat of CATEGORIES) {
      expect(cards.filter((c) => c.category === cat).length, cat).toBeLessThanOrEqual(Math.floor(count * 0.15));
    }
  });
});

describe('dilemmas: every card', () => {
  it('fits its limits and offers two options of the same size', () => {
    const bad = ALL.flatMap((c) => {
      const [a, b, lead] = [len(c.a), len(c.b), len(c.lead ?? '')];
      const why = [
        a > 56 || b > 56 ? 'option too long' : '', lead > 40 ? 'lead too long' : '', a + b + lead > 120 ? 'card too long' : '',
        Math.min(a, b) / Math.max(a, b) < 0.6 ? 'lopsided' : '', c.a === c.b ? 'same option twice' : '',
        [c.a, c.b].some((o) => /^or /i.test(o) || /\?$/.test(o)) ? 'not a bare phrase' : '',
      ].filter(Boolean);
      return why.length ? [`${c.id}: ${why.join(', ')}`] : [];
    });
    expect(bad).toEqual([]);
  });
  it('has unique ids and distinct text across the packs', () => {
    expect(ALL.map((c) => c.id)).toEqual(Array.from({ length: 300 }, (_, i) => `rth-${String(i + 1).padStart(4, '0')}`));
    expect(lintDeck(ALL, { textOf, maxLen: 122 }).filter((i) => i.rule === 'near-dup' || i.rule === 'dup-id')).toEqual([]);
  });
  it('keeps flirty cards rare and out of Silly and Thorny', () => {
    expect(ALL.filter((c) => c.heat === 1).length).toBeLessThanOrEqual(25);
    expect([...silly, ...thorny].every((c) => c.heat === 0)).toBe(true);
  });
  it('tags about twenty cards by setting and up to sixty with a follow-up of their own', () => {
    const placed = ALL.filter((c) => c.setting && c.setting !== 'anywhere').length;
    expect(placed).toBeGreaterThanOrEqual(15);
    expect(placed).toBeLessThanOrEqual(25);
    const asked = ALL.filter((c) => c.followUps).map((c) => c.followUps![0]!);
    expect(asked.length).toBeLessThanOrEqual(60);
    expect(asked.filter((f) => len(f) > 80)).toEqual([]);
  });
});

describe('split second pools', () => {
  it('has thirty pools of twelve that fit the tiles', () => {
    expect(POOLS).toHaveLength(30);
    expect(new Set(POOLS.map((p) => p.id)).size).toBe(30);
    for (const p of POOLS) {
      expect(p.items, p.id).toHaveLength(12);
      expect(len(p.title), p.title).toBeLessThanOrEqual(16);
      expect(len(p.talk), p.talk).toBeLessThanOrEqual(80);
      for (const i of p.items) expect(len(i), i).toBeLessThanOrEqual(22);
    }
  });
  it('never repeats an item, and only jobs carries a topic', () => {
    const items = POOLS.flatMap((p) => p.items.map((i) => i.toLowerCase()));
    expect(items.filter((x, i) => items.indexOf(x) !== i)).toEqual([]);
    expect(POOLS.filter((p) => p.topics).map((p) => p.id)).toEqual(['jobs']);
  });
  it('mentions no alcohol', () => {
    expect(POOLS.flatMap((p) => [p.title, p.talk, ...p.items]).filter((t) => DRINK.test(t))).toEqual([]);
  });
});

describe('small banks and tone', () => {
  it('has twelve generic follow-ups', () => {
    expect(FOLLOW_UPS).toHaveLength(12);
    expect(new Set(FOLLOW_UPS).size).toBe(12);
    for (const f of [...FOLLOW_UPS, ALL_MATCHED, NO_SPLITS]) expect(len(f), f).toBeLessThanOrEqual(80);
  });
  it('opens seven cards in a row with seven different short lines, the same on both phones', () => {
    expect(OPENERS.filter((o) => len(o) > 40)).toEqual([]);
    for (const seed of ['a', 'b', 'c', 'd']) {
      const lines = Array.from({ length: 7 }, (_, i) => openerFor(seed, i));
      expect(new Set(lines).size).toBe(7);
      expect(lines).toEqual(Array.from({ length: 7 }, (_, i) => openerFor(seed, i)));
    }
  });
  it('uses no banned word anywhere', () => {
    const words = [...ALL.flatMap((c) => [textOf(c), ...(c.followUps ?? [])]), ...POOLS.flatMap((p) => [p.title, p.talk, ...p.items]), ...FOLLOW_UPS, ...OPENERS, ALL_MATCHED, NO_SPLITS];
    expect(words.filter((w) => BANNED.test(w))).toEqual([]);
  });
});
