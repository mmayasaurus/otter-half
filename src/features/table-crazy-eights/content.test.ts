import { describe, expect, it } from 'vitest';
import { BETWEEN, LENGTH_CHOICE, PAGES, PRESETS, TEXT } from './content';

describe('the rules pages', () => {
  it('fit the sheet', () => {
    expect(PAGES).toHaveLength(6);
    for (const p of PAGES) {
      expect(p.title.length).toBeLessThanOrEqual(32);
      expect(p.body.length).toBeLessThanOrEqual(320);
    }
    expect(PAGES.filter((p) => p.demo)).toHaveLength(4);
  });
});

describe('what can be chosen', () => {
  it('is only what works', () => {
    expect(Object.keys(PRESETS)).toEqual(['classic', 'quick']);
    expect(LENGTH_CHOICE.kind === 'choice' && LENGTH_CHOICE.options.map((o) => o.label)).toEqual(['One hand', 'To 50', 'To 100']);
  });
});

describe('labels', () => {
  it('count properly', () => {
    expect(TEXT.stockLabel(24, 2)).toBe('Draw a card. 24 in the stock, 2 draws left this turn.');
    expect(TEXT.stockLabel(24, 1)).toBe('Draw a card. 24 in the stock, 1 draw left this turn.');
    expect(TEXT.badgeLabel('spades', 'Robin')).toBe('Suit to follow: spades, named by Robin.');
    expect(TEXT.badgeLabel('spades', null)).toBe('Suit to follow: spades.');
    expect(TEXT.suitButton('hearts', 3)).toBe('Name hearts. You hold 3.');
    expect(BETWEEN.points(1)).toBe('1 point');
  });
  it('keep the Tide lower case inside a sentence', () => expect(TEXT.threeDraws('The Tide')).toBe('Three draws and no match. Over to the Tide.'));
});
