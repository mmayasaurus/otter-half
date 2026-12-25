import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { checkCopy, closeEnough, normalizeGuess } from '@/kits/party-play-kit';
import easy from './easy';
import hard from './hard';
import { BANKS, BANK_SIZES, withWord } from './lines';
import medium from './medium';
import { CATEGORIES } from './rows';

const TIERS = [
  { name: 'easy', prefix: 'dde', tier: 1, cards: easy, quota: { things: 60, animals: 40, food: 35, nature: 25, places: 20, people: 10, actions: 10 } },
  { name: 'medium', prefix: 'ddm', tier: 2, cards: medium, quota: { actions: 45, things: 40, places: 30, people: 25, nature: 20, food: 20, animals: 20 } },
  { name: 'hard', prefix: 'ddh', tier: 3, cards: hard, quota: { sayings: 80, actions: 40, things: 30, people: 25, places: 25 } },
] as const;
const all = TIERS.flatMap((t) => t.cards);

describe('the word bank', () => {
  it.each(TIERS)('$name has 200 well-formed cards and keeps its quotas', ({ prefix, tier, cards, quota }) => {
    expect(cards).toHaveLength(200);
    for (const c of cards) {
      expect(c.id).toMatch(new RegExp(`^${prefix}-\\d{4}$`));
      expect(c.tier).toBe(tier);
      expect(c.text).toMatch(/^[a-z][a-z' -]{1,23}$/);
      expect(c.text.split(' ').length, c.text).toBeLessThanOrEqual(3);
      expect(c.alts?.length ?? 0, c.text).toBeLessThanOrEqual(4);
    }
    for (const [category, want] of Object.entries(quota)) {
      expect(Math.abs(cards.filter((c) => c.category === category).length - want), category).toBeLessThanOrEqual(5);
    }
  });

  it('passes the deck lint', () => {
    expect(new Set(all.map((c) => c.id)).size).toBe(600);
    const issues = lintDeck(all, { textOf: (c) => c.text, maxLen: 24, maxHeat: 0, categories: [...CATEGORIES], require: ['category'] });
    // a pillow fight is not a conflict
    const playful = all.filter((c) => /^(pillow|snowball) fight$/.test(c.text)).map((c) => c.id);
    expect(issues.filter((i) => i.level === 'error' || (i.rule === 'untagged-topic' && !playful.includes(i.cardId ?? '')))).toEqual([]);
  });

  it('never uses a text or an alternate twice', () => {
    const owner = new Map<string, string>();
    const twice: string[] = [];
    for (const c of all) {
      for (const t of [c.text, ...(c.alts ?? [])]) {
        const n = normalizeGuess(t);
        if (owner.has(n)) twice.push(`${t} (${owner.get(n)} and ${c.id})`);
        owner.set(n, c.id);
      }
    }
    expect(twice).toEqual([]);
  });

  it('accepts every card and alternate as its own answer', () => {
    for (const c of all) for (const t of [c.text, ...(c.alts ?? [])]) expect(closeEnough(t, c.text, c.alts), t).toBe(true);
  });

  it('has no two cards that would answer each other', () => {
    const mixed: string[] = [];
    for (const a of all) for (const b of all) if (a !== b && closeEnough(a.text, b.text, b.alts)) mixed.push(`${a.text} ~ ${b.text}`);
    expect(mixed).toEqual([]);
  }, 60_000);
});

describe('the copy banks', () => {
  it('have the agreed sizes, no repeats and no banned phrase', () => {
    for (const [name, lines] of Object.entries(BANKS)) {
      expect(lines, name).toHaveLength(BANK_SIZES[name as keyof typeof BANKS]);
      expect(new Set(lines).size).toBe(lines.length);
      for (const line of lines) {
        expect(checkCopy(line), line).toEqual([]);
        expect(line).not.toMatch(/%|\bstreak\b/i);
      }
    }
    for (const line of [...BANKS.SHRUG, ...BANKS.STUMPED]) expect(line).toContain('{word}');
  });
  it('puts the word in and starts with a capital', () => {
    expect(withWord('{word}. Honestly, same.', 'kite')).toBe('Kite. Honestly, same.');
    expect(withWord('It was {word}.', 'cold feet')).toBe('It was cold feet.');
  });
});
