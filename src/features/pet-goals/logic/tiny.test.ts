import { describe, expect, it } from 'vitest';
import { TINY_TEMPLATES, suggestTiny } from './tiny';

describe('suggestTiny', () => {
  it('has six templates and cycles through them', () => {
    expect(TINY_TEMPLATES).toHaveLength(6);
    const seen = [0, 1, 2, 3, 4, 5].map((i) => suggestTiny('Stretch my back', i));
    expect(new Set(seen).size).toBe(6);
    expect(suggestTiny('Stretch my back', 6)).toBe(seen[0]);
    expect(suggestTiny('Stretch my back', -1)).toBe(seen[5]);
  });

  it('inserts the title with its first letter lowered', () => {
    expect(suggestTiny('Stretch my back', 2)).toBe("The smallest piece of 'stretch my back'");
    expect(suggestTiny('  Water   the plant ', 2)).toBe("The smallest piece of 'water the plant'");
  });

  it('keeps acronyms and "I" as written', () => {
    expect(suggestTiny('DIY shelf', 2)).toBe("The smallest piece of 'DIY shelf'");
    expect(suggestTiny("I'm calling Sam", 2)).toBe("The smallest piece of 'I'm calling Sam'");
  });

  it('never exceeds the field limit, whatever the title', () => {
    const long = 'Sort through the very large box of cables behind the sofa ok';
    expect(long.length).toBe(60);
    for (let i = 0; i < 12; i++) expect(suggestTiny(long, i).length).toBeLessThanOrEqual(60);
  });

  it('skips title templates when there is no title yet', () => {
    for (let i = 0; i < 6; i++) expect(suggestTiny('   ', i)).not.toContain("''");
  });
});
