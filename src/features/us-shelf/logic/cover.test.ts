import { describe, expect, it } from 'vitest';
import { INVENTED, KIND_IDS } from '../copy';
import { COLOURS, PATTERNS, coverPlan, initialsOf } from './cover';

describe('drawn covers', () => {
  it('takes two telling initials', () => {
    expect(['The Third Oar', 'A Lighthouse for Beginners', 'Soup', 'The', '“Low Tide, High Tea”', 'élan vital', '🌊', '12 Quiet Boats'].map(initialsOf))
      .toEqual(['TO', 'LF', 'S', 'T', 'LT', 'ÉV', '', '1Q']);
  });
  it('is the same on both phones however the title is typed, and differs by kind', () => {
    expect(coverPlan('nine quiet ferries', 'film')).toMatchObject({ ...coverPlan('Nine  Quiet Ferries', 'film') });
    expect(new Set(KIND_IDS.map((k) => JSON.stringify(coverPlan('Marmalade Weather', k)))).size).toBeGreaterThan(4);
  });
  it('uses every pattern and colour somewhere on a full shelf', () => {
    const plans = INVENTED.flatMap((t) => KIND_IDS.map((k) => coverPlan(t, k)));
    expect(new Set(plans.map((p) => p.pattern)).size).toBe(PATTERNS.length);
    expect(new Set(plans.map((p) => p.colour)).size).toBe(COLOURS.length);
  });
});
