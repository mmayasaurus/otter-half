import { describe, expect, it } from 'vitest';
import {
  DAY_MS, HALF_MS, NEW_MOON_EPOCH, SYNODIC_DAYS, SYNODIC_MS, TIDE_MS, backdropTide, coveClock, coveSeason, litWords, moonLabel,
  moonPhase, storyTide, tideState, timeOfDay, timeOfDayForHour,
} from './clock';
import { rng } from './seeded';
import type { CoveSeason } from './types';

const utc = (s: string): Date => new Date(`${s}:00Z`);
const samples = (n: number): Date[] => {
  const r = rng('clock-samples');
  return Array.from({ length: n }, () => new Date(Date.UTC(1995, 0, 1) + Math.floor(r.next() * 45 * 365.25 * DAY_MS)));
};

describe('moon', () => {
  it.each(['1999-08-11T11:08', '2017-08-21T18:30', '2024-04-08T18:21', '2025-03-29T10:58', '2026-08-12T17:37'])('is new at %s', (when) => {
    const m = moonPhase(utc(when));
    expect(m.name).toBe('new');
    expect(Math.min(m.ageDays, SYNODIC_DAYS - m.ageDays)).toBeLessThan(1);
    expect(m.illumination).toBeLessThan(0.02);
  });

  it.each(['2000-01-21T04:40', '2025-03-14T06:55', '2026-03-03T11:38'])('is full at %s', (when) => {
    const m = moonPhase(utc(when));
    expect(m.name).toBe('full');
    expect(Math.abs(m.ageDays - SYNODIC_DAYS / 2)).toBeLessThan(1);
    expect(m.illumination).toBeGreaterThan(0.98);
  });

  it('waxes, then wanes, in both directions from the epoch', () => {
    for (const lap of [-40, -1, 0, 7, 300]) {
      const at = (f: number): string => moonPhase(new Date(NEW_MOON_EPOCH + (lap + f) * SYNODIC_MS)).name;
      expect([0.001, 0.25, 0.5, 0.75, 0.999].map(at)).toEqual(['new', 'waxing', 'full', 'waning', 'new']);
    }
  });

  it('describes itself', () => {
    expect(moonLabel(0)).toBe('New moon, dark');
    expect(moonLabel(0.19)).toBe('Waxing moon, about a third lit');
    expect(moonLabel(0.5)).toBe('Full moon, fully lit');
    expect(moonLabel(0.75)).toBe('Waning moon, about half lit');
    expect(moonLabel(Number.NaN)).toBe('New moon, dark');
    expect(litWords(2)).toBe('fully lit');
  });
});

describe('tide', () => {
  it('is high at the epoch and low-low half a tide later', () => {
    expect(tideState(new Date(NEW_MOON_EPOCH)).level).toBe('high');
    expect(tideState(new Date(NEW_MOON_EPOCH + TIDE_MS / 2)).level).toBe('low-low');
    expect(tideState(new Date(NEW_MOON_EPOCH + TIDE_MS / 4)).level).toBe('mid');
  });

  it('keeps its promises for 10,000 instants', () => {
    const seen = { high: 0, mid: 0, low: 0, 'low-low': 0 };
    for (const at of samples(10_000)) {
      const tide = tideState(at);
      const moon = moonPhase(at).name;
      if (tide.lowLowWindow !== (moon === 'new' || moon === 'full')) throw new Error(`window and moon disagree at ${at.toISOString()}`);
      if (tide.level === 'low-low' && !tide.lowLowWindow) throw new Error('low-low outside a window');
      if (tide.level === 'low' && tide.lowLowWindow) throw new Error('plain low inside a window');
      if (tide.nextLowLow.getTime() <= at.getTime()) throw new Error('nextLowLow is not after now');
      if (tide.nextLowLow.getTime() - at.getTime() > HALF_MS + 1) throw new Error('nextLowLow skipped a window');
      if (!!tide.windowEndsAt !== tide.lowLowWindow) throw new Error('windowEndsAt only in a window');
      if (tide.windowEndsAt && (tide.windowEndsAt.getTime() < at.getTime() || tide.windowEndsAt.getTime() - at.getTime() > 2 * DAY_MS)) throw new Error('bad window end');
      seen[tide.level]++;
    }
    expect(seen.high / 10_000).toBeCloseTo(1 / 3, 1);
    expect(seen.mid / 10_000).toBeCloseTo(1 / 3, 1);
    expect((seen.low + seen['low-low']) / 10_000).toBeCloseTo(1 / 3, 1);
  });

  it('opens 48-hour windows, 14.77 days apart', () => {
    let at = utc('2026-01-01T00:00');
    let last: number | undefined;
    for (let i = 0; i < 30; i++) {
      const opens = tideState(at).nextLowLow;
      expect(tideState(new Date(opens.getTime() - 60_000)).lowLowWindow).toBe(false);
      const inside = tideState(new Date(opens.getTime() + 60_000));
      expect(inside.lowLowWindow).toBe(true);
      expect((inside.windowEndsAt!.getTime() - opens.getTime()) / DAY_MS).toBeCloseTo(2, 6);
      expect(tideState(new Date(inside.windowEndsAt!.getTime() + 60_000)).lowLowWindow).toBe(false);
      if (last !== undefined) expect((opens.getTime() - last) / DAY_MS).toBeCloseTo(14.765, 2);
      last = opens.getTime();
      at = new Date(opens.getTime() + 60_000);
    }
  });

  it('stores low-low for a whole window, and draws it as low', () => {
    expect(storyTide(new Date(NEW_MOON_EPOCH))).toBe('low-low');
    expect(storyTide(new Date(NEW_MOON_EPOCH + 5 * DAY_MS))).toBe(tideState(new Date(NEW_MOON_EPOCH + 5 * DAY_MS)).level);
    expect((['low-low', 'low', 'mid', 'high'] as const).map(backdropTide)).toEqual(['low', 'low', 'mid', 'high']);
  });
});

describe('season and time of day', () => {
  it('gives every month its season, two apart across the equator', () => {
    const north = Array.from({ length: 12 }, (_, m) => coveSeason(new Date(Date.UTC(2026, m, 15)), 'north'));
    expect(north).toEqual([
      'stormlight', 'stormlight', 'welling', 'welling', 'welling', 'longlight', 'longlight', 'longlight', 'gathering', 'gathering', 'gathering', 'stormlight',
    ]);
    const year: CoveSeason[] = ['stormlight', 'welling', 'longlight', 'gathering'];
    north.forEach((s, m) => {
      const south = coveSeason(new Date(Date.UTC(2026, m, 15)), 'south');
      expect((year.indexOf(south) - year.indexOf(s) + 4) % 4).toBe(2);
    });
  });

  it('splits the day by local hour', () => {
    const hours = Array.from({ length: 24 }, (_, h) => timeOfDayForHour(h));
    expect(hours.map((t) => t[0] + t[1]!).join(' ')).toBe('ni ni ni ni ni da da da da da da da da da da da da du du du ni ni ni ni');
    expect([5, 7, 8, 16, 17, 19, 20, 4].map(timeOfDayForHour)).toEqual(['dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
    expect(timeOfDay(new Date(2026, 5, 1, 18, 30))).toBe('dusk');
  });

  it('puts the clock into words', () => {
    const c = coveClock(utc('2026-04-08T02:00'), 'north');
    expect(c.label).toMatch(/^(New|Waxing|Full|Waning) moon\. (High tide|Low tide|Low-low tide|Tide coming in|Tide going out)\. The Welling\.$/);
    expect(coveClock(new Date(Number.NaN), 'south').label).toContain('High tide');
  });
});
