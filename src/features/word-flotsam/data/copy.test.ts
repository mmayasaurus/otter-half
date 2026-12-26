import { describe, expect, it } from 'vitest';
import { CATCH_AGAIN, CATCH_LINES, fill, GOT_AWAY, HOW_TO, many, OTTER_LINES, pickLine, PLAY, PRAISE, praise, TEASES, VERDICT } from './copy';
import { ADJECTIVES, NOUNS } from './names';

describe('copy', () => {
  it('has enough to say, and says nothing twice', () => {
    const lines = Object.values(VERDICT).flat();
    expect(lines.length).toBeGreaterThanOrEqual(40);
    for (const set of [lines, OTTER_LINES, TEASES, CATCH_LINES, Object.values(PRAISE).flat()]) expect(new Set(set).size).toBe(set.length);
    for (const situation of Object.values(VERDICT)) expect(situation.length).toBeGreaterThanOrEqual(4);
    expect([OTTER_LINES.length, TEASES.length, HOW_TO.length, Object.values(PRAISE).flat().length]).toEqual([16, 12, 5, 12]);
    expect(CATCH_LINES.length + GOT_AWAY.length + 1).toBe(8);
    expect(CATCH_AGAIN).toBe('Another one, whole!');
  });
  it('fills every placeholder it uses', () => {
    for (const line of [...Object.values(VERDICT).flat(), ...CATCH_LINES, ...GOT_AWAY, ...Object.values(PLAY)]) {
      expect(fill(line, { me: 'A', partner: 'B', n: 3, word: 'C' })).not.toMatch(/[{}]/);
    }
  });
  it('praises by length, the fixed line first', () => {
    expect([3, 4, 5, 6].map((n) => praise('x'.repeat(n), 0))).toEqual(['Small fry.', 'On the line.', 'Good haul.', "That's a heavy one!"]);
  });
  it('says the same line on both phones', () => {
    expect(pickLine(VERDICT.draw, 'x.1')).toBe(pickLine(VERDICT.draw, 'x.1'));
    expect([many(1, 'word'), many(2, 'word')]).toEqual(['1 word', '2 words']);
  });
  it('has twenty by twenty names', () => {
    expect([new Set(ADJECTIVES).size, new Set(NOUNS).size]).toEqual([20, 20]);
  });
});
