import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { len } from '../logic/text';
import { NEVER_CATEGORIES, WHICH_CATEGORIES } from './card';
import type { NeverCard, WhichCard } from './card';
import { BOTH_NUDGES, CASE_LINES, HOW_IT_WORKS, NUDGES } from './lines';
import { cards as small } from './never.small';
import { cards as out } from './never.out';
import { cards as wayback } from './never.wayback';
import { cards as everyday } from './which.everyday';
import { cards as mischief } from './which.mischief';
import { cards as whatif } from './which.whatif';

const PACKS: [string, (WhichCard | NeverCard)[], number, number, readonly string[]][] = [
  ['everyday', everyday, 100, 2, WHICH_CATEGORIES], ['mischief', mischief, 80, 2, WHICH_CATEGORIES], ['whatif', whatif, 70, 3, WHICH_CATEGORIES],
  ['small', small, 110, 2, NEVER_CATEGORIES], ['out', out, 80, 2, NEVER_CATEGORIES], ['wayback', wayback, 60, 3, NEVER_CATEGORIES],
];
const which = [...everyday, ...mischief, ...whatif];
const never = [...small, ...out, ...wayback];
const DECKS: [string, (WhichCard | NeverCard)[], string, number, number, readonly string[]][] = [
  ['which', which, 'wch', 12, 70, WHICH_CATEGORIES], ['never', never, 'nvr', 12, 90, NEVER_CATEGORIES],
];
/** Overview section 8, as whole words. */
const BANNED = /\b(compatib\w*|score your relationship|fail(s|ed|ure)?|lose[rs]?|wrong|streaks?|refused|overdue|still waiting on|should|must|normal couples?|love languages?|truth-tellers?|liars?)\b|%/i;
const RANKING = /\b(better|worse|worst|more|less|least|smarter|lazier|messier|cheat|leave|divorce|break up)\b/i;
const DRINK = /\b(drunk|tipsy|hangover|hungover|beers?|wines?|cocktails?|booze|shots|pubs?|sober|bar|champagne|gin|rum|cider|whisky)\b/i;
const share = (cards: { depth: number }[], d: number) => cards.filter((c) => c.depth === d).length / cards.length;

describe.each(PACKS)('pack %s', (_, cards, count, maxDepth, categories) => {
  it('passes the deck kit lint without a single issue', () => {
    expect(lintDeck<{ text: string }>(cards, { textOf: (c) => c.text, maxHeat: 1, categories: [...categories], require: ['category', 'mood', 'minutes'] })).toEqual([]);
  });
  it('has its authored size and depths', () => {
    expect(cards).toHaveLength(count);
    expect(cards.filter((c) => c.depth > maxDepth).map((c) => c.id)).toEqual([]);
  });
});

describe.each(DECKS)('deck %s', (_, cards, prefix, min, max, categories) => {
  it('has 250 permanent ids and no two cards alike', () => {
    expect(cards.map((c) => c.id).sort()).toEqual(Array.from({ length: 250 }, (_x, i) => `${prefix}-${String(i + 1).padStart(4, '0')}`));
    expect(lintDeck<{ text: string }>(cards, { textOf: (c) => c.text }).filter((i) => i.rule === 'near-dup' || i.rule === 'dup-id')).toEqual([]);
  });
  it('writes phrases, not sentences', () => {
    const bad = cards.filter((c) => len(c.text) < min || len(c.text) > max || c.text[0] !== c.text[0]!.toLowerCase() || /[?.!…]$/.test(c.text));
    expect(bad.map((c) => `${c.id} (${len(c.text)}): ${c.text}`)).toEqual([]);
  });
  it('stays mostly in the shallows', () => {
    expect(share(cards, 1)).toBeGreaterThanOrEqual(0.6);
    expect(share(cards, 3)).toBeLessThanOrEqual(0.1);
    expect(cards.every((c) => c.depth <= 3 && c.heat <= 1)).toBe(true);
  });
  it('spreads its categories', () => {
    for (const cat of categories) {
      const n = cards.filter((c) => c.category === cat).length;
      expect(n, cat).toBeGreaterThan(5);
      expect(n, cat).toBeLessThanOrEqual(50);
    }
  });
  it('tags what a fence could be about', () => {
    const tagged = cards.filter((c) => c.topics?.length).length;
    expect(tagged).toBeGreaterThanOrEqual(30);
    expect(tagged).toBeLessThanOrEqual(50);
    expect(cards.filter((c) => /\bexe?s?\b/i.test(c.text) && !c.topics?.includes('exes')).map((c) => c.id)).toEqual([]);
  });
  it('uses no banned word and no drink', () => {
    const words = cards.flatMap((c) => [c.text, ...(c.followUps ?? []), 'title' in c ? c.title ?? '' : '']);
    expect(words.filter((w) => BANNED.test(w) || DRINK.test(w))).toEqual([]);
  });
});

describe('Which Otter? prompts', () => {
  it('never rank the two of you', () => { expect(which.filter((c) => RANKING.test(c.text)).map((c) => c.text)).toEqual([]); });
  it('carry about fifty honorifics that fit a plaque', () => {
    const titles = which.flatMap((c) => c.title ?? []);
    expect(titles.length).toBeGreaterThanOrEqual(45);
    expect(titles.length).toBeLessThanOrEqual(65);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles.filter((t) => len(t) > 40)).toEqual([]);
  });
  it('keep to the limits on flirting, exes, shared homes and shared pasts', () => {
    expect(which.filter((c) => c.heat === 1).length).toBeLessThanOrEqual(20);
    expect(which.filter((c) => c.topics?.includes('exes')).length).toBeLessThanOrEqual(6);
    expect(which.filter((c) => c.needs?.includes('cohabiting')).length).toBeLessThanOrEqual(25);
    expect(which.filter((c) => c.needs?.includes('shared-history')).length).toBeLessThanOrEqual(10);
    const placed = which.filter((c) => c.setting).length;
    expect(placed).toBeGreaterThanOrEqual(12);
    expect(placed).toBeLessThanOrEqual(18);
  });
});

describe('Never Have I Otter statements', () => {
  it('finish the sentence', () => { expect(never.filter((c) => /^(i|have|ever|never)\b/i.test(c.text)).map((c) => c.text)).toEqual([]); });
  it('keep to the limits on flirting and exes', () => {
    expect(never.filter((c) => c.heat === 1).length).toBeLessThanOrEqual(15);
    expect(never.filter((c) => c.topics?.includes('exes')).length).toBeLessThanOrEqual(8);
    expect(never.some((c) => c.topics?.includes('alcohol'))).toBe(false);
  });
  it('ask one short question of their own where they have one', () => {
    const asks = never.flatMap((c) => c.followUps ?? []);
    expect(asks.length).toBeGreaterThanOrEqual(75);
    expect(asks.filter((a) => len(a) > 80)).toEqual([]);
  });
});

describe('small banks', () => {
  it('have the right sizes and lengths', () => {
    expect([NUDGES, BOTH_NUDGES, CASE_LINES, HOW_IT_WORKS.which, HOW_IT_WORKS.never].map((b) => new Set(b).size)).toEqual([10, 6, 8, 5, 5]);
    expect(NUDGES.filter((n) => len(n) > 60)).toEqual([]);
    expect(CASE_LINES.filter((n) => len(n) > 40)).toEqual([]);
    const all = [...NUDGES, ...BOTH_NUDGES, ...CASE_LINES, ...HOW_IT_WORKS.which, ...HOW_IT_WORKS.never];
    expect(all.filter((w) => BANNED.test(w) || DRINK.test(w))).toEqual([]);
  });
});
