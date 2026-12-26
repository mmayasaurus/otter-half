import { describe, expect, it } from 'vitest';
import type { Keepsake, KeepsakeKind } from '@/kits/us-common-kit';
import { firstsOf } from './firsts';

const kept = (id: string, kind: KeepsakeKind, day: string, at = 1): Keepsake => ({ id, kind, day, at, title: id, by: 'both', source: { module: 'us-memories', kind: 'memory', id, title: id } });

describe('firsts', () => {
  it('takes the earliest of each kind, by day and then by time', () => {
    const rows = firstsOf([kept('m2', 'memory', '2026-02-02'), kept('m1b', 'memory', '2026-02-01', 9), kept('m1a', 'memory', '2026-02-01', 3), kept('a1', 'answer', '2026-05-01')]);
    expect(rows.map((r) => [r.keepsake.id, r.label])).toEqual([['a1', 'First answer kept'], ['m1a', 'First memory']]);
  });
  it("adds every first of the couple's own, oldest first, and never a milestone", () => {
    const rows = firstsOf([kept('sea', 'first', '2026-06-01'), kept('tent', 'first', '2025-06-01'), kept('days', 'milestone', '2024-01-01'), kept('g', 'gift', '2026-07-01')]);
    expect(rows.map((r) => [r.label, r.named])).toEqual([['First gift', false], ['tent', true], ['sea', true]]);
    expect(firstsOf([])).toEqual([]);
  });
});
