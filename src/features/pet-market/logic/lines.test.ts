import { describe, expect, it } from 'vitest';
import { DAILY_LINES, REACTIONS } from '../content/lines';
import { addDays } from './days';
import { pickLine, pickReaction } from './lines';

describe('pickLine', () => {
  it('is the same for the same day and Raft', () => {
    expect(pickLine('quill', '2026-01-14', 'raft-1', 15)).toBe(pickLine('quill', '2026-01-14', 'raft-1', 15));
  });
  it('never repeats on consecutive days and uses the whole pool', () => {
    for (const n of [2, 3, 15]) {
      let day = '2026-01-01';
      let last = -1;
      const used = new Set<number>();
      for (let i = 0; i < 400; i++) {
        const at = pickLine('marigold', day, `raft-${n}`, n);
        expect(at).not.toBe(last);
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThan(n);
        used.add(at);
        last = at;
        day = addDays(day, 1);
      }
      expect(used.size).toBe(n);
    }
  });
  it('differs between keepers and Rafts, and copes with a pool of one', () => {
    const month = (keeper: 'quill' | 'marigold', raft: string) => Array.from({ length: 30 }, (_, i) => pickLine(keeper, addDays('2026-01-01', i), raft, 15)).join();
    expect(month('quill', 'r')).not.toBe(month('marigold', 'r'));
    expect(month('quill', 'r')).not.toBe(month('quill', 's'));
    expect(pickLine('quill', '2026-01-14', 'r', 1)).toBe(0);
  });
});

describe('pickReaction', () => {
  it('gives the right keeper and fills the words in', () => {
    const got = pickReaction(REACTIONS, { when: 'bought', day: '2026-01-14', item: { id: 'x', name: 'Mended Net', wearable: false } });
    expect(got?.keeper).toBe('marigold');
    expect(got?.text).toContain('Mended Net');
    expect(pickReaction(REACTIONS, { when: 'wrapped', day: '2026-01-14', item: { id: 'x', name: 'X', wearable: false }, partnerName: 'Robin' })?.text).toContain('Robin');
    expect(pickReaction(REACTIONS, { when: 'bought', day: '2026-01-14', item: { id: 's', name: 'Scarf', wearable: true } })?.keeper).toBe('quill');
  });
  it('alternates who announces a fresh table', () => {
    const who = ['2026-01-14', '2026-01-15'].map((day) => pickReaction(REACTIONS, { when: 'fresh', day })?.keeper);
    expect(new Set(who).size).toBe(2);
  });
  it('is quiet when the pool is empty', () => {
    expect(pickReaction([], { when: 'fresh', day: '2026-01-14' })).toBeNull();
  });
});

describe('the pools', () => {
  it('have fifteen lines each, short enough for a bubble', () => {
    const all = [...DAILY_LINES.quill, ...DAILY_LINES.marigold];
    expect([DAILY_LINES.quill.length, DAILY_LINES.marigold.length]).toEqual([15, 15]);
    expect(new Set(all.map((l) => l.text)).size).toBe(30);
    for (const l of [...all, ...REACTIONS]) expect(l.text.length, l.text).toBeLessThanOrEqual(140);
  });
  it('have five reactions per keeper: two fresh, two bought, one wrapped', () => {
    for (const keeper of ['quill', 'marigold']) {
      expect(['fresh', 'bought', 'wrapped'].map((w) => REACTIONS.filter((r) => r.keeper === keeper && r.when === w).length)).toEqual([2, 2, 1]);
    }
  });
});
