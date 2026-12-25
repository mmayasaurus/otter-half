import { describe, expect, it } from 'vitest';
import { asUnit, nextUnit, quantities, UNITS, unitView, type AlmanacUnit } from './units';

type Split = [number, number];
const VECTORS: [since: string, today: string, days: number, weeks: Split, months: Split, years: Split, weekends: number, moons: number][] = [
  ['2021-03-12', '2026-12-25', 2114, [302, 0], [69, 13], [5, 288], 302, 72],
  ['2024-02-29', '2026-12-25', 1030, [147, 1], [33, 26], [2, 300], 147, 35],
  ['2023-08-31', '2024-03-01', 183, [26, 1], [6, 1], [0, 183], 26, 6],
  ['2024-01-31', '2024-03-30', 59, [8, 3], [1, 30], [0, 59], 8, 2],
  ['2020-02-29', '2021-02-28', 365, [52, 1], [12, 0], [1, 0], 53, 13],
  ['2020-02-29', '2021-02-27', 364, [52, 0], [11, 29], [0, 364], 52, 13],
  ['2026-12-19', '2026-12-20', 1, [0, 1], [0, 1], [0, 1], 1, 0],
  ['2026-12-20', '2026-12-26', 6, [0, 6], [0, 6], [0, 6], 0, 1],
  ['2026-12-20', '2026-12-27', 7, [1, 0], [0, 7], [0, 7], 1, 1],
  ['2026-01-01', '2026-12-31', 364, [52, 0], [11, 30], [0, 364], 52, 13],
];

describe('the counter vectors', () => {
  it.each(VECTORS)('%s to %s', (since, today, days, weeks, months, years, weekends, moons) => {
    expect(quantities('days', since, today)).toEqual([days, 0]);
    expect(quantities('weeks', since, today)).toEqual(weeks);
    expect(quantities('months', since, today)).toEqual(months);
    expect(quantities('years', since, today)).toEqual(years);
    expect(quantities('weekends', since, today)).toEqual([weekends, 0]);
    expect(quantities('moons', since, today)).toEqual([moons, 0]);
  });

  it.each(['2026-12-25', '2027-01-01'])('says Day one in every unit for %s', (since) => {
    for (const unit of UNITS) expect(unitView(unit, since, '2026-12-25')).toMatchObject({ big: 'Day one', caption: 'of you two' });
  });
});

describe('wording', () => {
  const words = (unit: AlmanacUnit, since: string, today: string): string => {
    const { big, caption } = unitView(unit, since, today);
    return `${big} | ${caption}`;
  };

  it('groups digits and joins the remainder', () => {
    expect(words('days', '2021-03-12', '2026-12-25')).toBe('2,114 | days together');
    expect(words('years', '2021-03-12', '2026-12-25')).toBe('5 | years and 288 days together');
    expect(words('months', '2021-03-12', '2026-12-25')).toBe('69 | months and 13 days together');
  });

  it('drops zero remainders', () => {
    expect(words('weeks', '2021-03-12', '2026-12-25')).toBe('302 | weeks together');
    expect(words('months', '2020-02-29', '2021-02-28')).toBe('12 | months together');
  });

  it('is singular at one', () => {
    expect(words('days', '2026-12-19', '2026-12-20')).toBe('1 | day together');
    expect(words('weekends', '2026-12-19', '2026-12-20')).toBe('1 | weekend together');
    expect(words('moons', '2026-12-20', '2026-12-26')).toBe('1 | full moon together');
    expect(words('years', '2020-02-29', '2021-02-28')).toBe('1 | year together');
    expect(words('weeks', '2020-02-29', '2021-02-28')).toBe('52 | weeks and 1 day together');
    expect(words('months', '2024-01-31', '2024-03-30')).toBe('1 | month and 30 days together');
  });

  it('lets the remainder stand alone when there is no whole unit', () => {
    expect(words('years', '2023-08-31', '2024-03-01')).toBe('183 | days together');
    expect(words('weeks', '2026-12-19', '2026-12-20')).toBe('1 | day together');
  });

  it('looks forward to the first weekend and the first full moon', () => {
    expect(words('weekends', '2026-12-20', '2026-12-26')).toBe('Soon | your first weekend is ahead');
    expect(words('moons', '2026-12-19', '2026-12-20')).toBe('Soon | your first full moon is ahead');
  });

  it('speaks a whole sentence', () => {
    expect(unitView('years', '2021-03-12', '2026-12-25').spoken).toMatch(/^5 years and 288 days together, since .*2021/);
  });
});

describe('cycling', () => {
  it('goes round all six and wraps', () => {
    let unit: AlmanacUnit = 'days';
    const seen = UNITS.map(() => (unit = nextUnit(unit)));
    expect(seen).toEqual(['weeks', 'months', 'years', 'weekends', 'moons', 'days']);
  });

  it('reads an unknown stored unit as days', () => {
    expect(asUnit('fortnights')).toBe('days');
    expect(asUnit(null)).toBe('days');
    expect(asUnit('moons')).toBe('moons');
  });
});
