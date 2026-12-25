import { describe, expect, it } from 'vitest';
import { hash14, kidOf, pairIdOf, pickIndex } from './ids';

describe('ids', () => {
  it('hash14 matches the golden value shared with the common kit', () => {
    expect(hash14('otter')).toBe('19y4dgp18wuw2z');
  });

  it('kidOf gives the common kit id for the five kinds of ref', () => {
    const id = '0mb2k7q1x9abcdefghij';
    for (const kind of ['memory', 'laugh', 'recollection', 'recap', 'page']) {
      expect(kidOf({ module: 'us-memories', kind, id, title: 'x' })).toBe(`k.us-memories.${kind}.${id}`);
    }
    expect(kidOf({ module: 'us-memories', kind: 'page', id: 'x'.repeat(60), title: '' })).toBe('k.us-memories.page.h1xwe6oa1m7voh4');
  });

  it('ignores the title and emoji of a ref', () => {
    const a = { module: 'us-dates', kind: 'plan', id: 'p1', title: 'Before' };
    expect(kidOf(a)).toBe(kidOf({ ...a, title: 'After', emoji: '🕯️' }));
  });

  it('pairIdOf stays inside the seal kit limits', () => {
    for (const kid of ['k.us-memories.memory.abc', 'k.us-dates.plan.é/ü', '']) expect(pairIdOf(kid)).toMatch(/^[a-z0-9]{15}$/);
  });

  it('pickIndex is stable and in range', () => {
    for (let i = 0; i < 200; i++) {
      const at = pickIndex(`k.${i}`, 7);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(7);
      expect(pickIndex(`k.${i}`, 7)).toBe(at);
    }
  });
});
