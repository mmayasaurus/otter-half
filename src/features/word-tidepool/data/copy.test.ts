import { describe, expect, it } from 'vitest';
import { fill, HOW_TO, OTTER_LINES, pickLine, PRAISE, praise, VERDICT } from './copy';

describe('copy', () => {
  it('has enough to say', () => {
    expect(Object.values(VERDICT).flat().length).toBeGreaterThanOrEqual(40);
    expect(new Set(OTTER_LINES).size).toBe(20);
    expect(HOW_TO).toHaveLength(6);
    expect(Object.keys(PRAISE)).toHaveLength(6);
    expect(praise('and', 0)).toBe('In the net.');
    expect(praise('anchorages', 0)).toBe('A whole whale of a word!');
  });
  it('fills every placeholder it uses', () => {
    for (const line of Object.values(VERDICT).flat()) expect(fill(line, { me: 'A', partner: 'B', n: 3, word: 'C' })).not.toMatch(/[{}]/);
  });
  it('says the same line on both phones', () => {
    expect(pickLine(VERDICT.draw, 'x.1')).toBe(pickLine(VERDICT.draw, 'x.1'));
  });
});
