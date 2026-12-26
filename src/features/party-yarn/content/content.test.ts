import * as lucide from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import type { Card, LintIssue } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import { DIE_ICONS } from '../components/dieIcons';
import { DIE_COUNT, GENRES, diceDeck, genreTitle, openerDeck, twistDeck } from '../deck';
import { countChars } from '../logic/text';
import dice from './dice';
import * as banks from './lines';
import twists from './twists';

const all = async <P>(packs: readonly { load(): Promise<Card<P>[]> }[]): Promise<Card<P>[]> => (await Promise.all(packs.map((p) => p.load()))).flat();
const problems = (issues: LintIssue[]) => issues.map((i) => `${i.cardId} ${i.rule} ${i.detail}`);

describe('openers', () => {
  it('has a hundred, in the sizes the shelves say, all clean', async () => {
    const cards = await all(openerDeck.def.packs);
    expect(cards).toHaveLength(100);
    for (const g of GENRES) expect(cards.filter((c) => c.genre === g.id)).toHaveLength(g.count);
    expect(problems(lintDeck(cards, { textOf: (c) => c.text, maxLen: 120, maxHeat: 1, categories: GENRES.map((g) => g.id), require: ['category', 'mood'] }))).toEqual([]);
    expect(new Set(cards.map((c) => c.id)).size).toBe(100);
    expect(cards.filter((c) => c.heat > 0).every((c) => c.genre === 'rom-com')).toBe(true);
  });
  it('is one sentence each', async () => {
    for (const c of await all(openerDeck.def.packs)) {
      expect(c.text, c.id).toMatch(/^["\p{Lu}].*\.$/u);
      expect(c.text, c.id).not.toMatch(/[.!?]\s/);
    }
  });
  it('titles every shelf, bottle and blank page', () => {
    expect([genreTitle('rom-com'), genreTitle('bottle'), genreTitle('blank')]).toEqual(['Romance-Comedy', 'From a bottle', 'Blank page']);
  });
});

describe('twists', () => {
  it('has forty short ones, all clean', async () => {
    expect(await all(twistDeck.def.packs)).toEqual(twists);
    expect(twists).toHaveLength(40);
    expect(problems(lintDeck(twists, { textOf: (c) => c.text, maxLen: 90, maxHeat: 0, require: ['mood'] }))).toEqual([]);
  });
});

describe('dice', () => {
  it('has sixty different things, all clean', async () => {
    expect(await all(diceDeck.def.packs)).toEqual(dice);
    expect(dice).toHaveLength(DIE_COUNT);
    expect(new Set(dice.map((d) => d.label)).size).toBe(60);
    expect(problems(lintDeck(dice, { textOf: (c) => c.label, maxLen: 16, maxHeat: 0 }))).toEqual([]);
    for (const d of dice) expect(d.label).toMatch(/^[a-z]+( [a-z]+)?$/);
  });
  it('can draw every one of them', () => {
    for (const { glyph, label } of dice) {
      if ('lucide' in glyph) {
        expect(lucide, label).toHaveProperty(glyph.lucide);
        expect(DIE_ICONS, label).toHaveProperty(glyph.lucide);
      } else {
        expect(glyph.d.length, label).toBeGreaterThan(0);
        expect(glyph.d.length, label).toBeLessThanOrEqual(6);
        for (const d of glyph.d) expect(d, label).toMatch(/^M[\d\sMmLlHhVvCcSsAaZz.,-]+$/);
      }
    }
    expect(dice.slice(0, 20).every((d) => 'd' in d.glyph)).toBe(true);
  });
});

describe('small banks', () => {
  it('has the right sizes and nothing that stings', () => {
    expect([banks.FOLDED_LINES.length, banks.READ_ALOUD_LINES.length, banks.LAST_LINE_NUDGES.length, banks.HOW_IT_WORKS.length]).toEqual([8, 8, 4, 4]);
    const lines = [...banks.FOLDED_LINES, ...banks.FOLDED_LINES_OPEN, ...banks.READ_ALOUD_LINES, ...banks.LAST_LINE_NUDGES, ...banks.HOW_IT_WORKS, banks.FALLBACK_TWIST.text];
    for (const line of lines) {
      expect(checkCopy(line), line).toEqual([]);
      expect(countChars(line)).toBeLessThanOrEqual(90);
    }
  });
});
