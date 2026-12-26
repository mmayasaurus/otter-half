import { describe, expect, it } from 'vitest';
import { speciesAt, SPOTS } from '../content';
import type { Zone } from '../model';
import { bucketOf, meterAt, planCast, sizeOf, weightOf, zoneOf, type CastInput } from './cast';

const ZONES: Zone[] = ['near', 'middle', 'far'];
const [bollard, shade, quiet] = SPOTS as [typeof SPOTS[number], typeof SPOTS[number], typeof SPOTS[number]];
const cast = (o: Partial<CastInput> = {}): CastInput => ({
  seed: 'seed', castId: 'c1', spot: bollard, zone: 'near', hour: 12, mine: new Set(['harbor-dab']), pair: new Set(['harbor-dab']), landingsHere: 1, sinceNew: 0, ...o,
});

describe('the throw', () => {
  it('swings up in 1.1 seconds and back again', () => {
    expect(meterAt(0)).toBe(0);
    expect(meterAt(0.55)).toBeCloseTo(50);
    expect(meterAt(1.1)).toBeCloseTo(100);
    expect(meterAt(1.65)).toBeCloseTo(50);
    expect(meterAt(2.2)).toBeCloseTo(0);
    expect(meterAt(3.3)).toBeCloseTo(100);
  });
  it('has three waters', () => {
    expect([0, 33.9, 34, 66.9, 67, 100].map(zoneOf)).toEqual(['near', 'near', 'middle', 'middle', 'far', 'far']);
  });
  it('knows the time of day', () => {
    expect([4, 5, 9, 10, 16, 17, 20, 21, 0].map(bucketOf)).toEqual(['night', 'early', 'early', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
  });
});

describe('who bites', () => {
  it('weighs rarity, water and hour', () => {
    const [dab, clerk, , , , lamp] = speciesAt('bollard-end') as [Parameters<typeof weightOf>[0], Parameters<typeof weightOf>[0], ...Parameters<typeof weightOf>[0][]];
    expect(weightOf(dab, 'near', 'night')).toBe(90);
    expect(weightOf(dab, 'far', 'day')).toBe(30);
    expect(weightOf(clerk, 'middle', 'day')).toBe(90);
    expect(weightOf(clerk, 'near', 'night')).toBe(10);
    expect(weightOf(lamp!, 'far', 'night')).toBe(27);
    expect(weightOf(lamp!, 'near', 'day')).toBe(3);
  });
  it('everyone of a spot can bite at every hour and from every water (20,000 casts each)', () => {
    for (const spot of SPOTS) {
      const ids = speciesAt(spot.id).map((s) => s.id);
      for (const hour of [5, 10, 17, 21]) for (const zone of ZONES) {
        const seen = new Set<string>();
        for (let i = 0; i < 20_000 && seen.size < ids.length; i++) {
          const p = planCast(cast({ spot, hour, zone, castId: `${hour}${zone}${i}`, pair: new Set(['harbor-dab', spot.oddity]) }));
          seen.add(p.species);
        }
        expect([...seen].toSorted(), `${spot.id} ${hour} ${zone}`).toEqual([...ids].toSorted());
      }
    }
  });
  it('covers all 24 hours through four buckets, so the test above is all of them', () => {
    expect(new Set(Array.from({ length: 24 }, (_, h) => bucketOf(h))).size).toBe(4);
  });
  it('promises somebody new within twelve landings, and the whole spot within 72', () => {
    for (let run = 0; run < 300; run++) {
      const spot = SPOTS[run % 3]!;
      const zone = ZONES[(run >> 2) % 3]!;
      const hour = (run * 7) % 24;
      const ids = speciesAt(spot.id).map((s) => s.id);
      // met one elsewhere, so nothing is arranged
      const mine = new Set(['someone-else']);
      let since = 0;
      let landings = 0;
      while (ids.some((id) => !mine.has(id))) {
        const p = planCast(cast({ spot, zone, hour, castId: `${run}.${landings}`, mine, pair: new Set([...mine, spot.oddity]), landingsHere: landings, sinceNew: since }));
        landings++;
        if (mine.has(p.species)) since++;
        else { mine.add(p.species); since = 0; }
        expect(since).toBeLessThan(12);
      }
      expect(landings).toBeLessThanOrEqual(72);
    }
  });
  it('lets the oddity up only after four landings here, about one cast in twelve, and once for the two of you', () => {
    const count = (o: Partial<CastInput>): number => Array.from({ length: 6000 }, (_, i) => planCast(cast({ ...o, castId: `o${i}` }))).filter((p) => p.oddity).length;
    expect(count({ landingsHere: 3 })).toBe(0);
    expect(count({ landingsHere: 4 }) / 6000).toBeCloseTo(1 / 12, 1);
    expect(count({ landingsHere: 40, pair: new Set(['odd-sock']) })).toBe(0);
    const odd = Array.from({ length: 100 }, (_, i) => planCast(cast({ landingsHere: 9, castId: `o${i}` }))).find((p) => p.oddity)!;
    expect(odd).toMatchObject({ species: 'odd-sock', mm: null, pattern: 'drifter', fight: 1, tell: 'tug', shy: false });
  });
});

describe('the arranged first catch', () => {
  it('is a Harbor Dab at the Bollard End, and an easy one anywhere else', () => {
    const none = { mine: new Set<string>(), pair: new Set<string>(['clerkfish']) };
    for (let i = 0; i < 50; i++) {
      expect(planCast(cast({ ...none, castId: `f${i}`, zone: 'far' }))).toMatchObject({ species: 'harbor-dab', first: true, waitMs: 2500, tells: 1, window: 4, pattern: 'drifter', fight: 1 });
    }
    expect(planCast(cast({ ...none, spot: shade })).species).toBe('kelp-dawdler');
    expect(planCast(cast({ ...none, spot: quiet }))).toMatchObject({ species: 'murmur-smelt', pattern: 'drifter', fight: 1 });
  });
});

describe('the rest of a cast', () => {
  it('waits 2.5 to 6 seconds, tells one to three times, and is the same wherever it is worked out', () => {
    const tells = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const p = planCast(cast({ castId: `w${i}` }));
      expect(p.waitMs).toBeGreaterThanOrEqual(2500);
      expect(p.waitMs).toBeLessThanOrEqual(6000);
      tells.add(p.tells);
      expect(planCast(cast({ castId: `w${i}` }))).toEqual(p);
    }
    expect([...tells].toSorted()).toEqual([1, 2, 3]);
  });
  it('measures inside the range, mostly near the middle, whatever the water', () => {
    const sizes = Array.from({ length: 3000 }, (_, i) => sizeOf('s', `m${i}`, [100, 200]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(100);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(200);
    expect(sizes.filter((n) => n >= 125 && n <= 175).length / 3000).toBeGreaterThan(0.65);
  });
});
