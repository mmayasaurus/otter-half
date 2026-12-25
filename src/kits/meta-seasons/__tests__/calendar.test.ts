import { describe, expect, it } from 'vitest';
import { addDays, addMonths, longDate, rangeLabel, weekday } from '../calendar/dates';
import { moonAt, moonPeaksBetween, moonTideOn, REF_NEW_MS } from '../calendar/moon';
import { raftDayDate, raftDayNumberOn, raftDayQuestion, raftDaysSoFar } from '../calendar/raftday';
import { guessHemisphere, oppositeSeason, seasonKeyOn, seasonLabel, seasonOn, seasonStartOn } from '../calendar/seasons';
import { nthSaturday, tideLine, tideOn, tidesBetween, tideWindow } from '../calendar/tides';
import {
  isPreparer, nextOccurrence, normaliseHonours, prepDateFor, sortForHeadline, validateYourDay, yearsOn, yourDayOn,
} from '../calendar/yourdays';
import { RAFT_DAY_QUESTIONS, RAFT_YEAR_QUESTIONS } from '../content/questions';
import { TIDES } from '../content/tides';
import type { SeasonId, YourDay } from '../types';

describe('dates', () => {
  it('knows weekdays from the calendar date', () => {
    expect(weekday('1970-01-01')).toBe(4);
    expect(weekday('2027-01-09')).toBe(6);
    expect(weekday('2026-12-25')).toBe(5);
    expect(weekday('1960-02-29')).toBe(1);
  });
  it('writes dates in words', () => {
    expect(longDate('2025-06-14')).toBe('Saturday 14 June');
    expect(longDate('2027-01-09', true)).toBe('Saturday 9 January 2027');
    expect(rangeLabel('2027-01-08', '2027-01-10')).toBe('Fri 8 to Sun 10 January');
    expect(rangeLabel('2027-01-31', '2027-02-02')).toBe('Sun 31 January to Tue 2 February');
  });
  it('shifts months across years', () => {
    expect(addMonths('2026-11', 3)).toBe('2027-02');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('seasons', () => {
  const north: SeasonId[] = [
    'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter',
  ];
  it('is right for every month in both hemispheres', () => {
    north.forEach((s, i) => {
      const m = String(i + 1).padStart(2, '0');
      expect(seasonOn(`2027-${m}-01`, 'north')).toBe(s);
      expect(seasonOn(`2027-${m}-28`, 'south')).toBe(oppositeSeason(s));
    });
  });
  it('handles the edges', () => {
    expect(seasonOn('2026-12-01', 'north')).toBe('winter');
    expect(seasonOn('2026-12-01', 'south')).toBe('summer');
    expect(seasonOn('2028-02-29', 'north')).toBe('winter');
    expect(seasonOn('2028-03-01', 'north')).toBe('spring');
  });
  it('names a season by the year it began in', () => {
    expect(seasonKeyOn('2027-01-14', 'north')).toBe('winter-2026');
    expect(seasonKeyOn('2027-01-14', 'south')).toBe('summer-2026');
    expect(seasonKeyOn('2026-12-01', 'north')).toBe('winter-2026');
    expect(seasonKeyOn('2027-06-30', 'south')).toBe('winter-2027');
    expect(seasonStartOn('2027-02-28', 'north')).toBe('2026-12-01');
    expect(seasonStartOn('2027-04-02', 'south')).toBe('2027-03-01');
  });
  it('has two sets of names', () => {
    expect(seasonLabel('winter', 'nature')).toBe('Winter');
    expect((['spring', 'summer', 'autumn', 'winter'] as const).map((s) => seasonLabel(s, 'cove'))).toEqual([
      'Welling', 'Longlight', 'Gathering', 'Stormlight',
    ]);
  });
  it('guesses the hemisphere from the zone', () => {
    const south = [
      'Australia/Sydney', 'Antarctica/Troll', 'Pacific/Auckland', 'America/Sao_Paulo', 'America/Argentina/Salta',
      'Africa/Johannesburg', 'Indian/Reunion', 'America/Lima',
    ];
    const north_ = ['Europe/London', 'America/New_York', 'Asia/Tokyo', 'Africa/Cairo', 'America/Bogota', 'UTC', ''];
    for (const z of south) expect(guessHemisphere(z), z).toBe('south');
    for (const z of north_) expect(guessHemisphere(z), z).toBe('north');
  });
});

describe('small tides', () => {
  const rows: [string, [string, string], [string, string]][] = [
    ['tide.first-slides', ['2027-01-08', '2027-01-10'], ['2027-07-09', '2027-07-11']],
    ['tide.petal-drift', ['2027-03-26', '2027-03-28'], ['2027-09-24', '2027-09-26']],
    ['tide.treasure-tide', ['2027-04-16', '2027-04-18'], ['2027-10-15', '2027-10-17']],
    ['tide.falling-stars', ['2027-07-16', '2027-07-18'], ['2027-01-15', '2027-01-17']],
    ['tide.glimmer-nights', ['2027-08-13', '2027-08-15'], ['2027-02-12', '2027-02-14']],
    ['tide.golden-kelp', ['2027-10-08', '2027-10-10'], ['2027-04-09', '2027-04-11']],
    ['tide.storm-watch', ['2027-11-19', '2027-11-21'], ['2027-05-14', '2027-05-16']],
    ['tide.lantern-nights', ['2027-12-17', '2027-12-19'], ['2027-06-18', '2027-06-20']],
  ];
  it.each(rows)('%s matches the 2027 reference dates', (id, n, s) => {
    expect(tideWindow(id, 2027, 'north')).toEqual({ start: n[0], end: n[1] });
    expect(tideWindow(id, 2027, 'south')).toEqual({ start: s[0], end: s[1] });
  });
  it('matches the 2026 reference dates', () => {
    expect(tideWindow('tide.lantern-nights', 2026, 'north')).toEqual({ start: '2026-12-18', end: '2026-12-20' });
    expect(tideWindow('tide.glimmer-nights', 2026, 'north')).toEqual({ start: '2026-08-07', end: '2026-08-09' });
    expect(tideWindow('tide.petal-drift', 2026, 'south')).toEqual({ start: '2026-09-25', end: '2026-09-27' });
  });
  it('finds the nth Saturday, also when a month starts on one', () => {
    expect(nthSaturday(2027, 5, 1)).toBe('2027-05-01'); // its Friday lies in April
    expect(addDays(nthSaturday(2027, 5, 1), -1)).toBe('2027-04-30');
    expect(nthSaturday(2027, 5, 5)).toBe('2027-05-29');
    expect(() => nthSaturday(2027, 2, 5)).toThrow(RangeError);
    expect(() => tideWindow('tide.nope', 2027, 'north')).toThrow(RangeError);
  });
  it('never has two tides at once and always eight a year', () => {
    for (const h of ['north', 'south'] as const) {
      const all = tidesBetween('2027-01-01', '2036-12-31', h);
      expect(all).toHaveLength(80);
      for (let i = 1; i < all.length; i++) expect(all[i].start > all[i - 1].end).toBe(true);
    }
  });
  it('gives each day of the window its own line', () => {
    const o = tideOn('2027-01-10', 'north')!;
    expect(o.tide.id).toBe('tide.first-slides');
    expect(tideLine(o, '2027-01-08')).toBe(o.tide.lines[0]);
    expect(tideLine(o, '2027-01-10')).toBe(o.tide.lines[2]);
    expect(tideOn('2027-01-11', 'north')).toBeNull();
    expect(TIDES).toHaveLength(8);
  });
});

describe('moon', () => {
  it('starts at the reference new moon', () => {
    expect(moonAt(REF_NEW_MS)).toEqual({ age: 0, phase: 'new' });
    expect(moonAt(REF_NEW_MS - 60_000).phase).toBe('new');
    expect(moonAt(REF_NEW_MS + 7 * 86_400_000).phase).toBe('waxing');
    expect(moonAt(REF_NEW_MS + 14.77 * 86_400_000).phase).toBe('full');
    expect(moonAt(REF_NEW_MS + 22 * 86_400_000).phase).toBe('waning');
  });
  it('matches the reference peaks', () => {
    expect(moonPeaksBetween('2026-12-09', '2027-02-06')).toEqual([
      { day: '2026-12-09', phase: 'new' }, { day: '2026-12-24', phase: 'full' }, { day: '2027-01-07', phase: 'new' },
      { day: '2027-01-22', phase: 'full' }, { day: '2027-02-06', phase: 'new' },
    ]);
  });
  it('has three-day windows', () => {
    const on = (d: string) => moonTideOn(d);
    expect(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'].map(on)).toEqual([null, 'full', 'full', 'full', null]);
    expect(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'].map(on)).toEqual([null, 'new', 'new', 'new', null]);
  });
  it('has 24 or 25 peaks in a year and no overlapping windows over ten years', () => {
    for (let y = 2026; y < 2036; y++) {
      const n = moonPeaksBetween(`${y}-01-01`, `${y}-12-31`).length;
      expect(n === 24 || n === 25).toBe(true);
    }
    const peaks = moonPeaksBetween('2026-01-01', '2035-12-31');
    for (let i = 1; i < peaks.length; i++) {
      expect(addDays(peaks[i].day, -1) > addDays(peaks[i - 1].day, 1)).toBe(true);
      expect(peaks[i].phase).not.toBe(peaks[i - 1].phase);
    }
    expect(moonPeaksBetween('2027-02-01', '2027-01-01')).toEqual([]);
  });
});

describe('Raft Day', () => {
  it('clamps to shorter months and comes back', () => {
    expect([1, 2, 3].map((n) => raftDayDate(n, '2026-01-31'))).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);
    expect(raftDayDate(12, '2028-02-29')).toBe('2029-02-28');
    expect(raftDayDate(48, '2028-02-29')).toBe('2032-02-29');
  });
  it('inverts for 100 months', () => {
    for (const paired of ['2026-01-31', '2028-02-29', '2026-12-06', '2027-03-30']) {
      for (let n = 1; n <= 100; n++) {
        const date = raftDayDate(n, paired);
        expect(raftDayNumberOn(date, paired)).toBe(n);
        expect(raftDaysSoFar(date, paired)).toBe(n);
        expect(raftDaysSoFar(addDays(date, -1), paired)).toBe(n - 1);
        expect(raftDayNumberOn(addDays(date, 1), paired)).toBeNull();
      }
    }
  });
  it('does not count the pairing day', () => {
    expect(raftDayNumberOn('2026-12-06', '2026-12-06')).toBeNull();
    expect(raftDayNumberOn('2026-11-06', '2026-12-06')).toBeNull();
  });
  it('picks the same question on both phones', () => {
    const q = (n: number) => raftDayQuestion(n, RAFT_DAY_QUESTIONS, RAFT_YEAR_QUESTIONS).id;
    expect([q(1), q(11), q(12), q(13), q(24), q(25), q(48), q(60)]).toEqual([
      'rd-01', 'rd-11', 'ry-1', 'rd-13', 'ry-2', 'rd-01', 'ry-4', 'ry-1',
    ]);
  });
});

describe('Your Days', () => {
  const leap = { month: 2, day: 29 };
  it('observes 29 February on the 28th without one', () => {
    expect(yourDayOn('2027-02-28', leap)).toBe(true);
    expect(yourDayOn('2028-02-28', leap)).toBe(false);
    expect(yourDayOn('2028-02-29', leap)).toBe(true);
    expect(nextOccurrence(leap, '2027-01-01')).toBe('2027-02-28');
    expect(nextOccurrence(leap, '2027-03-01')).toBe('2028-02-29');
  });
  it('wraps the year and counts today', () => {
    expect(nextOccurrence({ month: 1, day: 3 }, '2026-12-28')).toBe('2027-01-03');
    expect(nextOccurrence({ month: 6, day: 14 }, '2027-06-14')).toBe('2027-06-14');
  });
  it('prompts from seven days before until the day before', () => {
    const d = { month: 1, day: 3 };
    expect(prepDateFor(d, '2026-12-26')).toBeNull();
    expect(prepDateFor(d, '2026-12-27')).toBe('2027-01-03');
    expect(prepDateFor(d, '2027-01-02')).toBe('2027-01-03');
    expect(prepDateFor(d, '2027-01-03')).toBeNull();
    expect(prepDateFor(leap, '2027-02-27')).toBe('2027-02-28');
  });
  it('knows who prepares', () => {
    expect(isPreparer({ kind: 'birthday', honours: 'a' }, 'a')).toBe(false);
    expect(isPreparer({ kind: 'birthday', honours: 'a' }, 'b')).toBe(true);
    expect(isPreparer({ kind: 'custom' }, 'a')).toBe(true);
    expect(isPreparer({ kind: 'anniversary', honours: 'a' }, 'a')).toBe(true); // anniversaries are always ours
    expect(normaliseHonours({ kind: 'anniversary', honours: 'a' })).toBe('both');
  });
  it('validates', () => {
    const ok = { label: 'The day we met', month: 2, day: 29, kind: 'custom' as const };
    expect(validateYourDay(ok, 2027)).toBe(true);
    expect(validateYourDay({ ...ok, year: 2027 }, 2027)).toBe(true);
    for (const bad of [
      { label: '   ' }, { label: 'x'.repeat(25) }, { month: 13 }, { day: 30 }, { month: 4, day: 31 }, { year: 1899 },
      { year: 2028 }, { month: 1.5 },
    ]) expect(validateYourDay({ ...ok, ...bad }, 2027), JSON.stringify(bad)).toBe(false);
  });
  it('counts years and orders the headline', () => {
    expect(yearsOn('2027-06-14', { year: 2022 })).toBe(5);
    expect(yearsOn('2027-06-14', { year: 2027 })).toBeNull();
    expect(yearsOn('2027-06-14', {})).toBeNull();
    const d = (id: string, kind: YourDay['kind'], label: string): YourDay => ({ id, kind, label, month: 1, day: 1 });
    expect(sortForHeadline([d('1', 'custom', 'A'), d('2', 'birthday', 'B'), d('3', 'birthday', 'A'), d('4', 'anniversary', 'Z')]).map((x) => x.id))
      .toEqual(['4', '3', '2', '1']);
  });
});
