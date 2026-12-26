import { describe, expect, it } from 'vitest';
import { addDays } from '../calendar/dates';
import { ALMANAC_ITEMS, ITEM_STEPS, PATH_HEADLINE_STEP, PATH_KEY_AMOUNTS, PATH_STEPS, PATHS } from '../content/paths';
import type { ClaimDoc } from '../docs';
import {
  claimableOf, type Credit, creditPlan, progressOf, resolveActive, shelfOf, stepsOnDay, todayOn, wantSlots,
} from '../paths/engine';
import { catalogStatusOn, openTideGifts } from '../paths/tidegifts';
import type { ChartDayIn } from '../types';

const day = (n: number) => addDays('2027-01-04', n - 1);
const apply = (rec: Record<string, string[]>, plan: Credit[]) => {
  for (const c of plan) (rec[c.pathId] ??= []).push(c.id);
  return rec;
};
const plan = (chart: ChartDayIn[], recorded: Record<string, string[]>, over: Partial<Parameters<typeof creditPlan>[0]> = {}) =>
  creditPlan({ chart, openDay: day(1), recorded, explicitId: null, season: 'winter', ...over });
const full = (n: number = PATH_STEPS) => Array.from({ length: n }, (_, i) => `old.${i}`);

describe('today, after a switch', () => {
  it('tells steps here from steps on the path before', () => {
    const rec = { frostglass: ['2027-01-03.s1', '2027-01-04.s1', '2027-01-04.s2'], greenwater: ['2027-01-04.hold'] };
    expect(todayOn(rec, 'greenwater', day(1))).toEqual({ here: 1, elsewhere: 2, other: 'frostglass' });
    expect(todayOn(rec, 'frostglass', day(1))).toEqual({ here: 2, elsewhere: 1, other: 'greenwater' });
    expect(todayOn(rec, 'sunwake', day(1))).toMatchObject({ here: 0, elsewhere: 3, other: 'frostglass' });
    expect(todayOn(rec, 'greenwater', day(2))).toEqual({ here: 0, elsewhere: 0, other: null });
  });
});

describe('crediting', () => {
  it('earns at most three slots a day', () => {
    expect(wantSlots({ stamps: 0, held: false })).toEqual([]);
    expect(wantSlots({ stamps: 1, held: false })).toEqual(['s1']);
    expect(wantSlots({ stamps: 2, held: true })).toEqual(['s1', 's2', 'hold']);
    expect(wantSlots({ stamps: 0, held: true })).toEqual(['hold']);
  });
  it('is idempotent and follows a day as it fills up', () => {
    const rec: Record<string, string[]> = {};
    apply(rec, plan([{ day: day(1), stamps: 1, held: false }], rec));
    expect(rec).toEqual({ frostglass: ['2027-01-04.s1'] });
    const fullDay: ChartDayIn[] = [{ day: day(1), stamps: 2, held: true }];
    apply(rec, plan(fullDay, rec));
    expect(rec.frostglass).toHaveLength(3);
    expect(plan(fullDay, rec)).toEqual([]);
  });
  it('catches up a week, oldest first, but nothing before the opening day', () => {
    const chart: ChartDayIn[] = [5, 4, 3, 2, 1, 0, -1].map((n) => ({ day: day(n), stamps: 2, held: false }));
    const p = plan(chart, {}, { openDay: day(2) });
    expect(p.map((c) => c.day)).toEqual([2, 2, 3, 3, 4, 4, 5, 5].map(day));
    expect(plan(chart, {}, { openDay: null })).toEqual([]);
  });
  it('sends later slots of the same day to a newly chosen path and never credits one twice', () => {
    const rec: Record<string, string[]> = {};
    apply(rec, plan([{ day: day(1), stamps: 1, held: false }], rec));
    apply(rec, plan([{ day: day(1), stamps: 2, held: true }], rec, { explicitId: 'greenwater' }));
    expect(rec).toEqual({ frostglass: ['2027-01-04.s1'], greenwater: ['2027-01-04.s2', '2027-01-04.hold'] });
    expect(plan([{ day: day(1), stamps: 2, held: true }], rec, { explicitId: 'frostglass' })).toEqual([]);
    expect(stepsOnDay(rec, day(1))).toBe(3);
  });
  it('spills over at 28 and stops when every path is walked', () => {
    const rec: Record<string, string[]> = { frostglass: full(27) };
    const p = plan([{ day: day(1), stamps: 2, held: true }], rec);
    expect(p.map((c) => c.pathId)).toEqual(['frostglass', 'greenwater', 'greenwater']);
    const all = Object.fromEntries(PATHS.map((x) => [x.id, full()]));
    expect(plan([{ day: day(1), stamps: 2, held: true }], all)).toEqual([]);
    const last = { ...all, sunwake: full(27) };
    expect(plan([{ day: day(1), stamps: 2, held: true }], last)).toHaveLength(1);
  });
  it('keeps the promised pace to step 24', () => {
    const daysTo24 = (d: Omit<ChartDayIn, 'day'>) => {
      const rec: Record<string, string[]> = {};
      for (let n = 1; n < 60; n++) {
        apply(rec, plan([{ day: day(n), ...d }], rec));
        if ((rec.frostglass?.length ?? 0) >= PATH_HEADLINE_STEP) return n;
      }
      return -1;
    };
    expect(daysTo24({ stamps: 2, held: true })).toBe(8);
    expect(daysTo24({ stamps: 2, held: false })).toBe(12);
    expect(daysTo24({ stamps: 1, held: false })).toBe(24);
  });
});

describe('resolveActive', () => {
  it('prefers an unfinished choice, then the season, then the furthest along', () => {
    expect(resolveActive('sunwake', {}, 'winter')).toEqual({ pathId: 'sunwake', explicit: true });
    expect(resolveActive('sunwake', { sunwake: 28 }, 'winter')).toEqual({ pathId: 'frostglass', explicit: false });
    expect(resolveActive('made-up', {}, 'autumn')).toEqual({ pathId: 'emberleaf', explicit: false });
    expect(resolveActive(null, { frostglass: 28, sunwake: 4, emberleaf: 9 }, 'winter').pathId).toBe('emberleaf');
  });
  it('breaks ties by the season that comes soonest', () => {
    expect(resolveActive(null, { frostglass: 28 }, 'winter').pathId).toBe('greenwater');
    expect(resolveActive(null, { sunwake: 28 }, 'summer').pathId).toBe('emberleaf');
    expect(resolveActive(null, { sunwake: 28, emberleaf: 28 }, 'summer').pathId).toBe('frostglass');
  });
  it('is null when everything is walked', () => {
    const all = Object.fromEntries(PATHS.map((p) => [p.id, 28]));
    expect(resolveActive('sunwake', all, 'spring')).toEqual({ pathId: null, explicit: false });
  });
  it('orders the shelf from the current season', () => {
    expect(shelfOf('frostglass', 'winter').map((p) => p.id)).toEqual(['greenwater', 'sunwake', 'emberleaf']);
    expect(shelfOf('greenwater', 'winter').map((p) => p.id)).toEqual(['frostglass', 'sunwake', 'emberleaf']);
  });
});

describe('progress', () => {
  it('lists reached steps without a claim', () => {
    expect(claimableOf(5, new Set([1, 3]))).toEqual([2, 4, 5]);
    expect(claimableOf(99, new Set())).toHaveLength(28);
    expect(progressOf('x', undefined, [])).toMatchObject({ steps: 0, state: 'unwalked', claimable: [] });
    expect(progressOf('x', full(9), [2, 1])).toMatchObject({ steps: 9, state: 'walking', claimed: [1, 2] });
    expect(progressOf('x', full(40), [])).toMatchObject({ steps: 28, state: 'finished' });
  });
});

describe('tide gifts', () => {
  const claim = (over: Partial<ClaimDoc>): ClaimDoc => ({ kind: 'tide', by: 'a', at: 1, settled: true, ...over });
  const w = (year: number) => ({ tideId: 'tide.first-slides', year, day: `${year}-01-09` });
  it('gives the item once and shells in later years', () => {
    expect(openTideGifts([], new Map())).toEqual([]);
    expect(openTideGifts([w(2027), w(2028)], new Map())).toMatchObject([
      { claimId: 'tide.first-slides', kind: 'tide', year: 2027, itemRef: 'tide.first-slides.ramp' },
    ]);
    const claims = new Map([['tide.first-slides', claim({ year: 2027 })]]);
    expect(openTideGifts([w(2027)], claims)).toEqual([]);
    expect(openTideGifts([w(2027), w(2028)], claims)).toMatchObject([
      { claimId: 'tide.first-slides.2028', kind: 'tide-return', key: 'milestone.both.shells-30' },
    ]);
    claims.set('tide.first-slides.2028', claim({ kind: 'tide-return' }));
    expect(openTideGifts([w(2027), w(2028)], claims)).toEqual([]);
  });
  it('opens the catalog thirty days after the first window, for good', () => {
    const at = (d: string, created = '2027-01-01') => catalogStatusOn('tide.first-slides.ramp', d, created, 'north');
    expect(at('2027-01-10')).toBe('gift-only');
    expect(at('2027-02-08')).toBe('gift-only');
    expect(at('2027-02-09')).toBe('catalog'); // 10 January + 30
    expect(at('2028-01-08')).toBe('catalog');
    expect(at('2027-03-01', '2027-01-11')).toBe('gift-only'); // that window had already gone out
    expect(at('2028-02-08', '2027-01-11')).toBe('catalog');
    expect(catalogStatusOn('season.frostglass.bobble-hats', '2040-01-01', '2027-01-01', 'north')).toBe('gift-only');
    expect(catalogStatusOn('chair', '2040-01-01', '2027-01-01', 'north')).toBe('not-almanac');
  });
});

describe('path content', () => {
  it('follows the template on every path', () => {
    expect(PATHS.map((p) => p.season)).toEqual(['spring', 'summer', 'autumn', 'winter']);
    for (const p of PATHS) {
      expect(p.steps.map((s) => s.n)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
      expect(p.steps.filter((s) => s.headline).map((s) => s.n)).toEqual([24]);
      expect(p.steps.filter((s) => s.reward.itemRef).map((s) => s.n)).toEqual(ITEM_STEPS);
      expect(p.steps.reduce((n, s) => n + (s.reward.shells ?? 0), 0)).toBe(450);
      expect(p.steps.reduce((n, s) => n + (s.reward.pearls ?? 0), 0)).toBe(9);
      for (const s of p.steps) {
        const paid = s.key ? PATH_KEY_AMOUNTS[s.key] : {};
        expect({ shells: s.reward.shells, pearls: s.reward.pearls }).toEqual({ shells: paid.shells, pearls: paid.pearls });
        expect(Boolean(s.key)).toBe(![4, 9, 14, 19, 24].includes(s.n));
        if (s.reward.itemRef) {
          expect(s.reward.itemRef).toMatch(new RegExp(`^season\\.${p.id}\\.[a-z-]+$`));
          expect(s.name && s.icon && s.blurb).toBeTruthy();
        }
      }
    }
  });
  it('has 32 items with unique ids and names', () => {
    expect(ALMANAC_ITEMS).toHaveLength(32);
    for (const k of ['itemRef', 'name', 'blurb'] as const) expect(new Set(ALMANAC_ITEMS.map((i) => i[k])).size, k).toBe(32);
  });
});
