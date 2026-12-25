import { describe, expect, it } from 'vitest';
import { byDay, dayMain, monthGrid, pips, weekdayHeads } from './calendar';
import { addMonths, daysBetween, monthsBetween, weekDays, weekKeyOf, weekdayOf } from './days';

describe('dayMain', () => {
  it('is null for an empty day', () => expect(dayMain([])).toBeNull());
  it('picks the majority state', () => {
    expect(dayMain([{ state: 'still', at: 1 }, { state: 'choppy', at: 2 }, { state: 'still', at: 3 }])).toBe('still');
  });
  it('breaks a tie with the state of the latest entry among the tied states', () => {
    expect(dayMain([{ state: 'still', at: 1 }, { state: 'choppy', at: 2 }])).toBe('choppy');
    expect(dayMain([{ state: 'foggy', at: 9 }, { state: 'choppy', at: 2 }, { state: 'sparkling', at: 5 }])).toBe('foggy');
    expect(
      dayMain([{ state: 'still', at: 1 }, { state: 'still', at: 2 }, { state: 'choppy', at: 3 }, { state: 'choppy', at: 4 }, { state: 'foggy', at: 5 }]),
    ).toBe('choppy');
  });
});

describe('pips and grouping', () => {
  it('caps at three', () => expect([0, 1, 2, 3, 7].map(pips)).toEqual([0, 1, 2, 3, 3]));
  it('groups by day', () => {
    const m = byDay([{ day: '2026-12-01' }, { day: '2026-12-02' }, { day: '2026-12-01' }]);
    expect(m.get('2026-12-01')?.length).toBe(2);
    expect(m.size).toBe(2);
  });
});

describe('monthGrid', () => {
  it('lays out December 2026 from Monday', () => {
    const grid = monthGrid('2026-12', 1);
    expect(grid[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(grid.flat().filter(Boolean).length).toBe(31);
    expect(grid.every((row) => row.length === 7)).toBe(true);
  });
  it('lays out the same month from Sunday', () => {
    const grid = monthGrid('2026-12', 0);
    expect(grid[0].slice(0, 3)).toEqual([null, null, '2026-12-01']);
    expect(weekdayHeads(0)[0]).toBe('Sun');
    expect(weekdayHeads(1)[6]).toBe('Sun');
  });
  it('handles a leap February', () => expect(monthGrid('2028-02').flat().filter(Boolean).length).toBe(29));
});

describe('days', () => {
  it('weekday, differences and months', () => {
    expect(weekdayOf('2026-12-25')).toBe(5); // a Friday
    expect(daysBetween('2026-12-24', '2026-12-25')).toBe(1);
    expect(daysBetween('2026-10-26', '2026-12-25')).toBe(60);
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -2)).toBe('2025-11');
    expect(monthsBetween('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });
  it('ISO weeks', () => {
    expect(weekKeyOf('2026-12-25')).toBe('2026-W52');
    expect(weekKeyOf('2027-01-03')).toBe('2026-W53');
    expect(weekKeyOf('2027-01-04')).toBe('2027-W01');
    expect(weekDays('2026-12-25')[0]).toBe('2026-12-21');
    expect(weekDays('2026-12-25')[6]).toBe('2026-12-27');
  });
});
