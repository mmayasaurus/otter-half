import { describe, expect, it } from 'vitest';
import { BOAT_NAMES, COACH, RULES_PAGES, TEXT, VOLLEY_LINES, listed, volleyLine } from './content';

describe('content', () => {
  it('has forty short, different, cheerful boat names', () => {
    expect(BOAT_NAMES).toHaveLength(40);
    expect(new Set(BOAT_NAMES.map((n) => n.toLowerCase())).size).toBe(40);
    for (const name of BOAT_NAMES) {
      expect(name.length).toBeLessThanOrEqual(16);
      expect(name.split(' ').length).toBeLessThanOrEqual(3);
      expect(name).not.toMatch(/^the |sink|sunk|drown|dead|death|wreck|titan/i);
    }
  });

  it('keeps the rules pages inside the sheet', () => {
    expect(RULES_PAGES).toHaveLength(5);
    for (const page of RULES_PAGES) {
      expect(page.title.length).toBeLessThanOrEqual(32);
      expect(page.body.length).toBeLessThanOrEqual(320);
    }
  });

  it('has four lines for every volley, and never says three when two were thrown', () => {
    expect(VOLLEY_LINES).toHaveLength(4);
    for (const lines of VOLLEY_LINES) {
      expect(new Set(lines.map((l) => l(3))).size).toBe(4);
      for (const line of lines) expect(line(3).length).toBeLessThanOrEqual(60);
    }
    expect(volleyLine(0, [0, 1, 2], 0)).toBe('Three splashes. The fog is keeping quiet.');
    expect(volleyLine(0, [0, 1], 0)).toBe('Two splashes. The fog is keeping quiet.');
    expect(volleyLine(3, [2, 9, 10], 2)).toBe(volleyLine(3, [2, 9, 10], 2));
    expect(volleyLine(1, [3, 9, 10], 3)).toBe('Three out of three. Were you peeking?');
  });

  it('counts properly', () => {
    expect(COACH.firstAim(3)).toBe('Pick three patches of fog, then Fire.');
    expect(COACH.light(4)).toBe('Head Start: two pebbles a go, for four more volleys.');
    expect(COACH.light(1)).toBe('Head Start: two pebbles a go, for one more volley.');
    expect(TEXT.myBoat(0, 3, 1, false)).toBe("That's the Damp Biscuit. One plonk so far.");
    expect(TEXT.myBoat(0, 3, 2, false)).toBe("That's the Damp Biscuit. Two plonks so far.");
    expect([listed(['a1']), listed(['a1', 'b2']), listed(['a1', 'b2', 'c3'])]).toEqual(['a1', 'a1 and b2', 'a1, b2 and c3']);
  });
});
