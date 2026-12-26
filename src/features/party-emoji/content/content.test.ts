import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import { BUDGET, MIN_EMOJI } from '../config';
import { phraseProblems } from '../logic/compose';
import { board, content, hit } from '../logic/guess';
import type { Tier } from '../logic/types';
import { CARD_CATEGORIES, CATEGORY_LABEL, phraseDeck } from './deck';
import easy from './easy';
import hard from './hard';
import { TABS, isKey, keyOf, labelOf, searchKeys } from './keyboard';
import { BOLD, LINE_BANKS, MUTTERS, WARM_MISS, missLine, resultLine } from './lines';
import medium from './medium';

const packs = [{ tier: 1 as Tier, prefix: 'ege', cards: easy }, { tier: 2 as Tier, prefix: 'egm', cards: medium }, { tier: 3 as Tier, prefix: 'egh', cards: hard }];
const all = packs.flatMap((p) => p.cards);
const list = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('phrases', () => {
  it('has the split of the spec', () => {
    const split = packs.map((p) => CARD_CATEGORIES.map((c) => p.cards.filter((x) => x.category === c).length));
    expect(split).toEqual([[40, 10, 30, 30, 15, 15], [25, 30, 20, 20, 20, 25], [10, 45, 10, 10, 20, 25]]);
    expect(phraseDeck.def.packs.map((p) => p.count)).toEqual(packs.map((p) => p.cards.length));
    expect(CARD_CATEGORIES.every((c) => CATEGORY_LABEL[c])).toBe(true);
  });
  it('passes the deck lint', () => {
    const issues = lintDeck(all, { textOf: (c) => c.text, maxLen: 32, maxHeat: 1, categories: [...CARD_CATEGORIES], require: ['category', 'mood', 'minutes'] });
    expect(issues).toEqual([]);
    expect(all.filter((c) => c.heat === 1).length).toBeLessThanOrEqual(15);
  });
  it('keeps ids and tiers in their packs', () => {
    for (const p of packs) expect(p.cards.filter((c) => c.tier !== p.tier || !new RegExp(`^${p.prefix}-\\d{4}$`).test(c.id))).toEqual([]);
    expect(new Set(list(all)).size).toBe(400);
  });
  it('can be typed and fitted into the blanks', () => {
    expect(all.filter((c) => {
      const words = c.text.split(' ');
      const big = board(c.text, []).words.filter((w) => w.hidden);
      return words.length < 2 || words.length > 5 || Array.from(c.text).length > 32 || /\d/.test(c.text) || c.text !== c.text.toLowerCase()
        || big.length < 2 || phraseProblems(c.text).length > 0;
    }).map((c) => c.text)).toEqual([]);
  });
  it('can be said with this keyboard', () => {
    expect(all.filter((c) => !c.eg || c.eg.length < MIN_EMOJI || c.eg.length > BUDGET[c.tier] || !c.eg.every(isKey) || c.eg.some((e) => c.ban?.includes(e)))
      .map((c) => `${c.text}: ${c.eg?.filter((e) => !isKey(e) || c.ban?.includes(e)).join(' ')}`)).toEqual([]);
  });
  it('bars emoji on hard cards only', () => {
    expect([...easy, ...medium].filter((c) => c.ban)).toEqual([]);
    const barred = hard.filter((c) => c.ban);
    expect(barred.length).toBeGreaterThanOrEqual(90);
    expect(barred.filter((c) => c.ban!.length > 3 || !c.ban!.every(isKey)).map((c) => `${c.text}: ${c.ban!.join(' ')}`)).toEqual([]);
  });
  it('has only alternates that are needed', () => {
    expect(all.filter((c) => (c.alts?.length ?? 0) > 4).map((c) => c.text)).toEqual([]);
    expect(all.flatMap((c) => (c.alts ?? []).filter((a, i) => hit(a, c.text, c.alts!.filter((_, j) => j < i))).map((a) => `${c.text} <- ${a}`))).toEqual([]);
    expect(all.flatMap((c) => (c.alts ?? []).filter((a) => Array.from(a).length > 40)).length).toBe(0);
  });
  it('has no two phrases that answer each other', { timeout: 30_000 }, () => { // 160,000 pairs, on a busy machine
    const said = all.map((c) => ({ id: c.id, text: c.text, words: content(c.text) }));
    // a cheap necessary condition first
    const near = (w: string, c: string): boolean => (w[0] === c[0] || c.length > 6) && Math.abs(w.length - c.length) <= 5;
    const clashes: string[] = [];
    for (const b of all) {
      for (const cand of [b.text, ...(b.alts ?? [])]) {
        const C = content(cand);
        for (const a of said) {
          if (a.id === b.id || !C.every((c) => a.words.some((w) => near(w, c))) && a.words.join('') !== C.join('')) continue;
          if (hit(a.text, cand)) clashes.push(`${a.text} -> ${cand}`);
        }
      }
    }
    expect(clashes).toEqual([]);
  });
  it('never uses a name of the game rules in a phrase', () =>
    expect(all.filter((c) => /\b(fail|lose|wrong|streak|should|must)\b/i.test([c.text, ...(c.alts ?? [])].join(' '))).map((c) => c.text)).toEqual([]));
});

describe('the keyboard', () => {
  const keys = TABS.flatMap((t) => t.keys);
  it('has 300 different keys with different names', () => {
    expect(keys).toHaveLength(300);
    expect(TABS.map((t) => t.keys.length)).toEqual([44, 30, 34, 38, 42, 34, 26, 24, 28]);
    expect(new Set(keys.map((k) => k.e)).size).toBe(300);
    expect(new Set(keys.map((k) => k.l)).size).toBe(300);
    expect(keys.filter((k) => !k.l.trim())).toEqual([]);
  });
  it('holds single emoji that phones of 2019 can draw', () => {
    expect(keys.filter((k) => !/^(\p{Emoji_Presentation}|\p{Extended_Pictographic}️)$/u.test(k.e)).map((k) => k.l)).toEqual([]);
    // code points that came with Emoji 13 and later
    const late = /[\u{1F6D6}-\u{1F6DF}\u{1F6FB}-\u{1F6FF}\u{1F7F0}\u{1F90C}\u{1F972}\u{1F977}-\u{1F979}\u{1F9A3}\u{1F9A4}\u{1F9AB}-\u{1F9AD}\u{1F9CB}\u{1F9CC}\u{1FA74}-\u{1FA77}\u{1FA7B}-\u{1FA7F}\u{1FA83}-\u{1FA8F}\u{1FA96}-\u{1FAFF}]/u;
    expect(keys.filter((k) => late.test(k.e)).map((k) => k.l)).toEqual([]);
  });
  it('finds by the start of a word, names first', () => {
    expect(searchKeys('rain').slice(0, 2).map((k) => k.l)).toEqual(['rain cloud', 'rainbow']);
    expect(searchKeys('  TV ').map((k) => k.l)).toEqual(['television']);
    expect(searchKeys('qqq')).toEqual([]);
    expect(searchKeys(' ')).toEqual([]);
    expect(searchKeys('big wheel').map((k) => k.l)).toEqual(['big wheel']);
    expect([keyOf('🛏️')?.l, labelOf('🦖')]).toEqual(['bed', 'a picture']);
  });
});

describe('lines', () => {
  it('passes the copy check in every bank', () => {
    expect(Object.values(LINE_BANKS).map((b) => b.length)).toEqual([12, 12, 12, 8, 8, 10]);
    for (const line of Object.values(LINE_BANKS).flat()) {
      expect(checkCopy(line), line).toEqual([]);
      expect(line).not.toMatch(/\b(fail|lose|wrong|streak|should|must)/i);
    }
    expect(WARM_MISS.every((l) => l.split('{word}').length === 2)).toBe(true);
    expect(MUTTERS.flat().every(isKey)).toBe(true);
  });
  it('picks a remark that stays the same', () => {
    const e = { id: 'x', outcome: 'solved' as const, glyph: ['🌙', '💤', '🌙'], guesses: ['a'] };
    expect(resultLine(e)).toBe(resultLine(e));
    expect(resultLine({ ...e, glyph: ['🌙', '🌙', '🌙'] })).toBe(BOLD);
    expect(missLine('s', ['bed', 'sofa'])).toMatchObject({ word: 'bed and sofa' });
    expect(missLine('s', []).word).toBe('');
  });
});
