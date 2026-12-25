import { describe, expect, it } from 'vitest';
import { cellLabel, gridStart, layoutMonth, shiftMonth } from './month';
import { ME, YOU, occ } from './testkit';

const START = gridStart('2026-06-15', 1); // Monday 1 June 2026
const cell = (cells: ReturnType<typeof layoutMonth>, day: string) => cells.find((c) => c.day === day)!;
const single = (n: number, day = '2026-06-10') => Array.from({ length: n }, (_, i) => occ(`e${i}`, { day, start: `1${i}:00` }));

describe('grid', () => {
  it('starts on the chosen weekday and has 42 days', () => {
    expect(START).toBe('2026-06-01');
    expect(gridStart('2026-06-15', 0)).toBe('2026-05-31');
    const cells = layoutMonth([], START);
    expect([cells.length, cells[41].day]).toEqual([42, '2026-07-12']);
  });
  it('moves by month inside its range', () => {
    expect(shiftMonth('2026-01-31', 1)).toBe('2026-02-28');
    expect(shiftMonth('1970-01-10', -1)).toBe('1970-01-01');
    expect(shiftMonth('2100-12-10', 1)).toBe('2100-12-31');
  });
});

describe('dots', () => {
  it('shows three, or two and a count', () => {
    expect(cell(layoutMonth(single(3), START), '2026-06-10')).toMatchObject({ more: 0, count: 3, dots: { length: 3 } });
    expect(cell(layoutMonth(single(4), START), '2026-06-10')).toMatchObject({ more: 2, count: 4, dots: { length: 2 } });
  });
  it('carries ownership in list order', () => {
    const list = [occ('a', { day: '2026-06-10', who: ME }), occ('b', { day: '2026-06-10', who: YOU, start: '08:00' }), occ('c', { day: '2026-06-10', start: '09:00' })];
    expect(cell(layoutMonth(list, START), '2026-06-10').dots.map((d) => d.who)).toEqual([ME, YOU, 'both']);
  });
  it('marks a wrapped surprise', () => {
    const o = occ('a', { day: '2026-06-10', title: '', surprise: { by: ME, keep: 'day' } });
    expect(cell(layoutMonth([o], START), '2026-06-10').dots[0].wrapped).toBe(true);
  });
});

describe('bars', () => {
  it('joins a plan over several days and never doubles it as a dot', () => {
    const cells = layoutMonth([occ('trip', { day: '2026-06-09', endDay: '2026-06-11' })], START);
    expect(['09', '10', '11'].map((d) => cell(cells, `2026-06-${d}`).bars[0])).toMatchObject([
      { startsHere: true, endsHere: false }, { startsHere: false, endsHere: false }, { startsHere: false, endsHere: true },
    ]);
    expect(cell(cells, '2026-06-10').dots).toEqual([]);
  });
  it('gives overlapping plans two lanes and counts a third', () => {
    const cells = layoutMonth([
      occ('a', { day: '2026-06-08', endDay: '2026-06-12' }), occ('b', { day: '2026-06-09', endDay: '2026-06-10' }), occ('c', { day: '2026-06-10', endDay: '2026-06-11' }),
    ], START);
    expect(cell(cells, '2026-06-10').bars.map((b) => b?.key)).toEqual(['a', 'b']);
    expect([cell(cells, '2026-06-10').more, cell(cells, '2026-06-11').more, cell(cells, '2026-06-12').more]).toEqual([1, 1, 0]);
    expect(cell(cells, '2026-06-10').count).toBe(3);
  });
  it('breaks at a week edge and stays square there', () => {
    const cells = layoutMonth([occ('a', { day: '2026-06-06', endDay: '2026-06-09' })], START);
    expect(cell(cells, '2026-06-07').bars[0]).toMatchObject({ startsHere: false, endsHere: false });
    expect(cell(cells, '2026-06-08').bars[0]).toMatchObject({ startsHere: false, endsHere: false });
    expect(cell(cells, '2026-06-09').bars[0]).toMatchObject({ endsHere: true });
  });
  it('clips plans that reach outside the grid', () => {
    const cells = layoutMonth([occ('a', { day: '2026-05-20', endDay: '2026-08-01' })], START);
    expect(cells.every((c) => c.bars[0]?.key === 'a')).toBe(true);
  });
});

it('labels a cell with counts, not colours', () => {
  const mark = { key: 'x', day: '2026-06-13', kind: 'date' as const, title: "Sam's birthday", emoji: '🎂' };
  expect(cellLabel({ day: '2026-06-13', count: 2 }, [mark], { selected: true })).toBe("Saturday 13 June, 2 plans, Sam's birthday, selected");
  expect(cellLabel({ day: '2026-06-13', count: 0 }, [])).toBe('Saturday 13 June');
});
