import { describe, expect, it } from 'vitest';
import { COACH, HEADLINES, PRESET_TEXT, RULES_PAGES } from './content';

describe('copy', () => {
  it('fits its places', () => {
    expect(COACH).toHaveLength(8);
    for (const line of COACH) expect(line.length).toBeLessThanOrEqual(70);
    for (const lines of Object.values(HEADLINES)) {
      expect(new Set(lines).size).toBe(6);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(48);
    }
    expect(RULES_PAGES).toHaveLength(6);
    for (const page of RULES_PAGES) {
      expect(page.title.length).toBeLessThanOrEqual(32);
      expect(page.body.length).toBeLessThanOrEqual(320);
    }
  });
  it('keeps its table manners', () => {
    const all = JSON.stringify([HEADLINES, COACH, PRESET_TEXT, RULES_PAGES]).toLowerCase();
    for (const word of ['casino', 'bet', 'jackpot', 'wager', 'loser', 'his ', 'her ']) expect(all).not.toMatch(new RegExp(`\\b${word}\\b`));
    for (const line of HEADLINES.void) expect(line).not.toMatch(/[{}]/);
  });
});
