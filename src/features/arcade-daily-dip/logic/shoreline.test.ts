import { describe, expect, it } from 'vitest';
import { keyOfDayNumber, dayNumber } from './dayMath';
import {
  cleanDays, layoutShoreline, milestonePearls, milestonesReached, shoreCountLabel, SHORE_MILESTONES, stripPreview,
  type ShoreDay,
} from './shoreline';

/** `n` consecutive days starting at `from`, cycling through a few games. */
function run(from: string, n: number): ShoreDay[] {
  const games = ['arcade-tidestack', 'arcade-urchin-hunt', 'arcade-hold-paws', 'arcade-glass-jars'];
  const start = dayNumber(from);
  return Array.from({ length: n }, (_, i) => ({ raftDay: keyOfDayNumber(start + i), gameId: games[i % games.length]! }));
}

describe('layoutShoreline', () => {
  it('returns nothing for an empty beach', () => {
    expect(layoutShoreline([])).toEqual([]);
    expect(stripPreview([])).toEqual([]);
  });

  it('drops invalid keys and de-duplicates by day (first wins)', () => {
    const days: ShoreDay[] = [
      { raftDay: '2026-12-25', gameId: 'arcade-tidestack' },
      { raftDay: 'not-a-day', gameId: 'arcade-tidestack' },
      { raftDay: '2026-02-30', gameId: 'arcade-tidestack' },
      { raftDay: '2026-12-25', gameId: 'arcade-cairn' },
      { raftDay: '2026-12-24', gameId: 'arcade-hold-paws' },
    ];
    expect(cleanDays(days)).toEqual([
      { raftDay: '2026-12-24', gameId: 'arcade-hold-paws' },
      { raftDay: '2026-12-25', gameId: 'arcade-tidestack' },
    ]);
    const strips = layoutShoreline(days);
    expect(strips).toHaveLength(1);
    expect(strips[0]!.count).toBe(2);
    expect(strips[0]!.spots.map((s) => s.gameId)).toEqual(['arcade-hold-paws', 'arcade-tidestack']);
  });

  it('numbers shells ascending across months and years, whatever the input order', () => {
    const days = [...run('2026-11-28', 8), ...run('2026-12-30', 4)].reverse();
    const strips = layoutShoreline(days);
    expect(strips.map((s) => s.month)).toEqual(['2027-01', '2026-12', '2026-11']); // newest month first
    const all = [...strips].reverse().flatMap((s) => s.spots);
    expect(all.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const keys = all.map((s) => s.raftDay);
    expect([...keys].sort()).toEqual(keys); // oldest first inside and across strips
    expect(strips[2]!.count).toBe(3);
    expect(strips[1]!.count).toBe(7);
    expect(strips[0]!.count).toBe(2);
  });

  it('snakes: even rows run left to right, odd rows right to left', () => {
    const [strip] = layoutShoreline(run('2026-12-01', 14));
    const xs = strip!.spots.map((s) => s.x);
    // jitter is at most ±0.04, a column is 1/6 wide, so ordering inside a row is strict
    for (let i = 1; i < 6; i++) expect(xs[i]!).toBeGreaterThan(xs[i - 1]!);
    for (let i = 7; i < 12; i++) expect(xs[i]!).toBeLessThan(xs[i - 1]!);
    expect(xs[13]!).toBeGreaterThan(xs[12]!);
    // the first shell of the second row sits under the last shell of the first row
    expect(Math.abs(xs[6]! - xs[5]!)).toBeLessThan(0.09);
    // rows step down by 56px (± the wave and jitter)
    expect(strip!.spots[6]!.y - strip!.spots[5]!.y).toBeGreaterThan(40);
  });

  it('honours a custom row width', () => {
    const [strip] = layoutShoreline(run('2026-12-01', 9), 4);
    expect(strip!.height).toBe(40 + 3 * 56);
    expect(strip!.spots[4]!.x).toBeGreaterThan(strip!.spots[5]!.x); // second row runs right to left
  });

  it('sets strip heights from the row count', () => {
    expect(layoutShoreline(run('2026-12-01', 1))[0]!.height).toBe(96);
    expect(layoutShoreline(run('2026-12-01', 6))[0]!.height).toBe(96);
    expect(layoutShoreline(run('2026-12-01', 7))[0]!.height).toBe(152);
    expect(layoutShoreline(run('2026-12-01', 31))[0]!.height).toBe(40 + 6 * 56);
  });

  it('marks milestones at 10 and 25 and nowhere else in a 30-shell beach', () => {
    const all = layoutShoreline(run('2026-11-01', 30)).flatMap((s) => s.spots);
    const marked = all.filter((s) => s.milestone !== undefined).map((s) => [s.index, s.milestone]);
    expect(marked.sort((a, b) => a[0]! - b[0]!)).toEqual([[10, 10], [25, 25]]);
    expect(all.find((s) => s.index === 9)).not.toHaveProperty('milestone');
  });

  it('is deterministic: the same input gives a deep-equal beach', () => {
    const days = run('2026-10-20', 45);
    expect(layoutShoreline(days)).toEqual(layoutShoreline([...days].reverse()));
    expect(stripPreview(days)).toEqual(stripPreview([...days]));
  });

  it('keeps every spot inside its bounds', () => {
    const strips = layoutShoreline(run('2025-01-01', 400));
    for (const strip of strips) {
      for (const s of strip.spots) {
        expect(s.x).toBeGreaterThanOrEqual(0.06);
        expect(s.x).toBeLessThanOrEqual(0.94);
        expect(s.y).toBeGreaterThan(0);
        expect(s.y).toBeLessThan(strip.height);
        expect(s.rot).toBeGreaterThanOrEqual(-24);
        expect(s.rot).toBeLessThanOrEqual(24);
        expect(s.scale).toBeGreaterThanOrEqual(0.86);
        expect(s.scale).toBeLessThanOrEqual(1.14);
        expect([0, 1, 2, 3]).toContain(s.tone);
      }
    }
  });

  it('gives a day the same look wherever it appears', () => {
    const days = run('2026-11-01', 40);
    const full = layoutShoreline(days).flatMap((s) => s.spots);
    for (const p of stripPreview(days)) {
      const twin = full.find((s) => s.raftDay === p.raftDay)!;
      expect([p.rot, p.scale, p.tone, p.shape, p.index]).toEqual([twin.rot, twin.scale, twin.tone, twin.shape, twin.index]);
    }
  });

  it('maps games to shells and falls back to a cockle', () => {
    const [strip] = layoutShoreline([
      { raftDay: '2026-12-01', gameId: 'arcade-tidestack' },
      { raftDay: '2026-12-02', gameId: 'arcade-urchin-hunt' },
      { raftDay: '2026-12-03', gameId: 'arcade-from-the-future' },
      { raftDay: '2026-12-04', gameId: 'constructor' },
    ]);
    expect(strip!.spots.map((s) => s.shape)).toEqual(['cone', 'sand-dollar', 'cockle', 'cockle']);
  });

  it('leaves no slot for a day that is not in the list', () => {
    const days = [...run('2026-12-01', 3), ...run('2026-12-20', 3)]; // a 16-day gap
    const [strip] = layoutShoreline(days);
    expect(strip!.count).toBe(6);
    expect(strip!.height).toBe(96); // still one row
    expect(strip!.spots.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('stripPreview', () => {
  it('takes the newest days, keeps their real indices and milestones, on one row', () => {
    const days = run('2026-11-01', 30);
    const spots = stripPreview(days);
    expect(spots).toHaveLength(14);
    expect(spots.map((s) => s.index)).toEqual([17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(spots.find((s) => s.index === 25)!.milestone).toBe(25);
    for (let i = 1; i < spots.length; i++) expect(spots[i]!.x).toBeGreaterThan(spots[i - 1]!.x);
    expect(spots[0]!.x).toBeCloseTo(0.5 / 14);
    expect(spots[2]!.y).toBe(34);
    expect(spots[5]!.y).toBe(14);
  });
  it('shows fewer when the beach is small, and respects count', () => {
    expect(stripPreview(run('2026-12-01', 3))).toHaveLength(3);
    expect(stripPreview(run('2026-12-01', 20), 5).map((s) => s.index)).toEqual([16, 17, 18, 19, 20]);
    expect(stripPreview(run('2026-12-01', 20), 0)).toEqual([]);
  });
});

describe('milestones', () => {
  it('lists the milestone values reached', () => {
    expect(milestonesReached(0)).toEqual([]);
    expect(milestonesReached(9)).toEqual([]);
    expect(milestonesReached(10)).toEqual([10]);
    expect(milestonesReached(120)).toEqual([10, 25, 50, 100]);
    expect(milestonesReached(5000)).toEqual([...SHORE_MILESTONES]);
  });
  it('pays 3 Pearls at 100 and 365 and 1 otherwise', () => {
    expect(SHORE_MILESTONES.map(milestonePearls)).toEqual([1, 1, 1, 3, 1, 3, 1, 1, 1]);
  });
  it('words the count', () => {
    expect(shoreCountLabel(0)).toBe('0 days you both dipped');
    expect(shoreCountLabel(1)).toBe('1 day you both dipped');
    expect(shoreCountLabel(43)).toBe('43 days you both dipped');
  });
});
