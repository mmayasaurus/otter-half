import { describe, expect, it } from 'vitest';
import { FEATURES, SPICY, hub, make } from './__fixtures__/manifests';
import { featuredFor } from './featured';
import { hash32, raftWeek } from './seed';

const WEEK = 7 * 86_400_000;
const monday = Date.UTC(2026, 11, 28);
const games = Array.from({ length: 12 }, (_, i) => make(`arcade-g${i}`));

describe('raftWeek', () => {
  it('handles year boundaries in UTC', () => {
    for (let d = 0; d < 7; d++) expect(raftWeek(monday + d * 86_400_000)).toBe('2026-W53');
    expect(raftWeek(monday + WEEK - 1)).toBe('2026-W53');
    expect(raftWeek(Date.UTC(2027, 0, 4))).toBe('2027-W01');
    expect(raftWeek(monday - 1)).toBe('2026-W52');
    expect(raftWeek(Date.UTC(2024, 11, 30))).toBe('2025-W01');
  });
});

describe('featuredFor', () => {
  it('is the same all week, whatever the order of the registry', () => {
    const first = featuredFor(monday, 'raft-1', games);
    expect(featuredFor(monday + WEEK - 1, 'raft-1', [...games].reverse())).toEqual(first);
  });

  it('changes over the weeks and never repeats last week’s raw winner', () => {
    const picks = new Set<string | null>();
    for (let w = 0; w < 40; w++) {
      const at = monday + w * WEEK;
      const { game } = featuredFor(at, 'raft-1', games);
      const before = raftWeek(at - WEEK);
      const raw = [...games].sort((a, b) => hash32(`raft-1|${before}|${b.id}`) - hash32(`raft-1|${before}|${a.id}`))[0].id;
      expect(game).not.toBe(raw);
      picks.add(game);
    }
    expect(picks.size).toBeGreaterThan(6);
  });

  it('only features what may be featured', () => {
    const pair = featuredFor(monday, 'raft-1', [...FEATURES, hub(SPICY)]);
    expect(FEATURES.find((f) => f.id === pair.game)?.pillar).toBe('play');
    expect(['us-tide-question', 'pet-calm']).toContain(pair.together); // us-lists opted out
    for (let w = 0; w < 30; w++) expect(featuredFor(monday + w * WEEK, 'r', [hub(SPICY)]).game).toBeNull();
    expect(featuredFor(monday, 'r', [make('rpg-a'), make('us-a', { listed: false })])).toMatchObject({ game: null, together: null });
  });
});
