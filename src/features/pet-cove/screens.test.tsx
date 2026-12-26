import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COVE_PLACES } from '@/kits/pet-cove-kit';
import { STARTER_KIT, getItem } from '@/kits/pet-goods-kit';
import { BREATH_TOTAL_MS, breathStep } from './breath';
import { spanOf, spanUntil } from './LowTideSheet';
import { whereLine } from './OtterSheets';
import { DRAWN_PLACES, PlaceArt } from './placeArt';
import { candidates, keepsakePool } from './paddle';
import { S, withArticle } from './strings';
import { waveBucket } from './Wave';

describe('place pictures', () => {
  it('has a drawing for every place on the map', () => {
    expect([...DRAWN_PLACES].sort()).toEqual(COVE_PLACES.map((p) => p.module).sort());
  });
  it('falls back to the emoji of a place it does not know', () => {
    expect(renderToStaticMarkup(<PlaceArt module="constructor" icon="🪸" />)).toContain('🪸');
  });
});

describe('low tide spans', () => {
  it('count the end day in', () => {
    expect(spanUntil('open', '2026-02-27')).toBeUndefined();
    expect(spanUntil('today', '2026-02-27')).toBe('2026-02-27');
    expect(spanUntil('three', '2026-02-27')).toBe('2026-03-01');
    expect(spanUntil('week', '2026-02-27')).toBe('2026-03-05');
  });
});

describe('how long I rest', () => {
  it('names the chip only while it is still true', () => {
    expect(spanOf(undefined, '2026-02-27')).toBe('open');
    expect(spanOf('2026-02-27', '2026-02-27')).toBe('today');
    expect(spanOf('2026-03-01', '2026-02-27')).toBe('three');
    expect(spanOf('2026-03-01', '2026-02-28')).toBeNull(); // the second of three days
  });
});

describe('whereabouts in words', () => {
  it('reads a finished voyage as home, with no hint that something waits', () => {
    expect(whereLine({ state: 'voyage', until: 1000, label: 'x' }, 2000)).toBe(S.atHome);
    expect(whereLine({ state: 'voyage', until: 3000, label: 'a loop' }, 2000)).toContain('Out on a loop. Back around');
  });
});

describe('small clocks', () => {
  it('allows one wave per clock hour', () => {
    expect(waveBucket(3_599_999)).toBe(0);
    expect(waveBucket(3_600_000)).toBe(1);
  });
  it('does not count a sleeping phone as breathing', () => {
    expect(breathStep(BREATH_TOTAL_MS)).toBe(1000);
    expect(breathStep(-5)).toBe(0);
    expect(breathStep(16)).toBe(16);
  });
});

describe('first keepsakes', () => {
  it('are common ones that nobody owns from the start', () => {
    const pool = keepsakePool();
    expect(pool.length).toBeGreaterThanOrEqual(3);
    for (const id of pool) {
      expect(getItem(id)?.rarity).toBe('common');
      expect(STARTER_KIT.member).not.toContain(id);
    }
  });
  it('read well in the middle of a sentence, every one of them', () => {
    for (const id of keepsakePool()) {
      const phrase = withArticle(getItem(id)?.name ?? '');
      expect(phrase).toMatch(/^(a|an|the|some|half a) [A-Z]/);
      expect(phrase).not.toMatch(/^an? (a|an|the|some|half) /i);
    }
  });
  it('offers the same three on both phones', () => {
    const three = candidates('raft-1');
    expect(new Set(three).size).toBe(3);
    expect(candidates('raft-1')).toEqual(three);
  });
});
