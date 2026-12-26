import { describe, expect, it } from 'vitest';
import {
  compareOcc, expand, findOcc, inYear, nextOccDay, normalizeSeries, orphans, planPatternChange, samePattern, shiftRule,
} from './expand';
import { event, exception, occ, weekly } from './testkit';
import type { Rule } from '../model';

const days = (list: { day: string }[]): string[] => list.map((o) => o.day);

describe('expand: one-offs', () => {
  const list = [
    event('in', { day: '2026-06-10' }),
    event('out', { day: '2026-07-10' }),
    event('straddle', { day: '2026-05-30', endDay: '2026-06-02' }),
    event('gone', { day: '2026-06-11', deletedAt: 5 }),
  ];
  it('keeps what touches the range', () => {
    expect(expand(list, [], '2026-06-01', '2026-06-30').map((o) => o.key)).toEqual(['straddle', 'in']);
  });
});

describe('expand: series', () => {
  it('repeats weekly on chosen weekdays', () => {
    const e = event('gym', { day: '2026-06-01', repeat: weekly('2026-06-01', [1, 4]) });
    expect(days(expand([e], [], '2026-06-01', '2026-06-14'))).toEqual(['2026-06-01', '2026-06-04', '2026-06-08', '2026-06-11']);
  });
  it('repeats every second Thursday across a month and a clock change, at the stored time', () => {
    const e = event('clean', { day: '2026-03-12', start: '18:00', tz: 'Europe/Berlin', repeat: weekly('2026-03-12', [4], 2) });
    const occs = expand([e], [], '2026-03-01', '2026-04-30');
    expect(days(occs)).toEqual(['2026-03-12', '2026-03-26', '2026-04-09', '2026-04-23']);
    expect(new Set(occs.map((o) => o.start))).toEqual(new Set(['18:00']));
  });
  it('clamps the 31st, follows the last day, and gives 29 February a day every year', () => {
    const m31: Rule = { mode: 'schedule', every: 1, unit: 'month', monthDay: 31, anchor: '2026-01-31' };
    expect(days(expand([event('a', { day: '2026-01-31', repeat: m31 })], [], '2026-02-01', '2026-04-30'))).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);
    const last: Rule = { mode: 'schedule', every: 1, unit: 'month', monthDay: 'last', anchor: '2026-01-31' };
    expect(days(expand([event('a', { day: '2026-01-31', repeat: last })], [], '2026-02-01', '2026-03-31'))).toEqual(['2026-02-28', '2026-03-31']);
    const leap: Rule = { mode: 'schedule', every: 1, unit: 'year', anchor: '2024-02-29' };
    expect(days(expand([event('a', { day: '2024-02-29', repeat: leap })], [], '2025-01-01', '2028-12-31')))
      .toEqual(['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
    expect(inYear('2024-02-29', 2027)).toBe('2027-02-28');
  });
  it('stops at until', () => {
    const e = event('a', { day: '2026-06-01', repeat: weekly('2026-06-01', [1], 1, '2026-06-15') });
    expect(days(expand([e], [], '2026-06-01', '2026-07-30'))).toEqual(['2026-06-01', '2026-06-08', '2026-06-15']);
  });
  it('finds long occurrences that began before the range', () => {
    const e = event('a', { day: '2026-06-05', endDay: '2026-06-08', repeat: weekly('2026-06-05', [5]) });
    const [o] = expand([e], [], '2026-06-07', '2026-06-07');
    expect([o.day, o.endDay, o.key]).toEqual(['2026-06-05', '2026-06-08', 'a.2026-06-05']);
  });
  it('respects the cap', () => {
    const daily: Rule = { mode: 'schedule', every: 1, unit: 'day', anchor: '2026-01-01' };
    expect(expand([event('a', { day: '2026-01-01', repeat: daily })], [], '2026-01-01', '2028-12-31')).toHaveLength(400);
  });
});

describe('expand: one-day changes', () => {
  const e = event('film', { day: '2026-06-05', start: '20:00', tz: 'UTC', place: 'Sofa', notes: 'bring socks', repeat: weekly('2026-06-05', [5]) });
  const on = (x: ReturnType<typeof exception>, from = '2026-06-01', to = '2026-06-30') => expand([e], [x], from, to);
  it('drops a cancelled day', () => {
    expect(days(on(exception('film', '2026-06-12', null, { cancelled: true })))).toEqual(['2026-06-05', '2026-06-19', '2026-06-26']);
  });
  it('overlays changed fields, and an empty string means empty', () => {
    const o = on(exception('film', '2026-06-12', { start: '18:00', place: '', remind: [] })).find((x) => x.occDay === '2026-06-12')!;
    expect(o).toMatchObject({ start: '18:00', notes: 'bring socks', changed: true, title: 'film', remind: [] });
    expect(o.place).toBeUndefined();
  });
  it('a null key inherits again', () => {
    const o = on(exception('film', '2026-06-12', { start: null })).find((x) => x.occDay === '2026-06-12')!;
    expect([o.start, o.changed]).toEqual(['20:00', false]);
  });
  it('moves a day into and out of the range, keeping its key', () => {
    const x = exception('film', '2026-06-26', { day: '2026-07-02' });
    expect(days(on(x))).toEqual(['2026-06-05', '2026-06-12', '2026-06-19']);
    const july = on(x, '2026-07-01', '2026-07-02');
    expect(july.map((o) => [o.key, o.day])).toEqual([['film.2026-06-26', '2026-07-02']]);
  });
  it('ignores a change to a day the rule no longer makes, and lists it as an orphan', () => {
    const x = exception('film', '2026-06-10', { day: '2026-06-11', title: 'ghost' });
    expect(days(on(x))).toEqual(['2026-06-05', '2026-06-12', '2026-06-19', '2026-06-26']);
    expect(orphans([e], [x, exception('film', '2026-06-12', {}), exception('film', '2026-06-13', {}, { deletedAt: 3 })])).toEqual(['film.2026-06-10']);
  });
  it('keeps the state of a one-off on the event and of a series day on its exception', () => {
    const o = on(exception('film', '2026-06-12', null, { happenedAt: 9 })).map((x) => x.state.happenedAt);
    expect(o).toEqual([null, 9, null, null]);
  });
});

describe('compareOcc', () => {
  it('orders by day, width, clock and title, stably', () => {
    const list = [
      occ('d', { day: '2026-06-02', start: '09:00', title: 'b' }), occ('c', { day: '2026-06-02', start: '09:00', title: 'a' }),
      occ('b', { day: '2026-06-02', start: '08:00', title: 'z' }), occ('a', { day: '2026-06-02', title: 'z' }),
      occ('s', { day: '2026-06-02', endDay: '2026-06-03', start: '23:00', title: 'a' }), occ('0', { day: '2026-06-01', start: '23:00' }),
    ];
    expect([...list].sort(compareOcc).map((o) => o.key)).toEqual(['0', 'a', 's', 'b', 'c', 'd']);
    expect([...list].reverse().sort(compareOcc).map((o) => o.key)).toEqual(['0', 'a', 's', 'b', 'c', 'd']);
  });
});

describe('findOcc and nextOccDay', () => {
  const e = event('a', { day: '2026-06-05', repeat: weekly('2026-06-05', [5], 1, '2026-06-19') });
  it('finds only real, uncancelled days', () => {
    expect(findOcc(e, '2026-06-12')?.key).toBe('a.2026-06-12');
    expect(findOcc(e, '2026-06-13')).toBeNull();
    expect(findOcc(e, null)).toBeNull();
    expect(findOcc(e, '2026-06-12', exception('a', '2026-06-12', null, { cancelled: true }))).toBeNull();
  });
  it('opens a series on the next day it has, or its last one', () => {
    expect(nextOccDay(e, [], '2026-06-06')).toBe('2026-06-12');
    expect(nextOccDay(e, [exception('a', '2026-06-12', null, { cancelled: true })], '2026-06-06')).toBe('2026-06-19');
    expect(nextOccDay(e, [], '2026-08-01')).toBe('2026-06-19');
    expect(nextOccDay(e, [], '2026-01-01')).toBe('2026-06-05');
  });
});

describe('normalizeSeries', () => {
  it('moves the first day onto the rule and keeps the length', () => {
    expect(normalizeSeries('2026-06-02', '2026-06-04', weekly('2026-06-02', [5]))).toMatchObject({ day: '2026-06-05', endDay: '2026-06-07', repeat: { anchor: '2026-06-05' } });
  });
  it('leaves a day that already fits', () => {
    expect(normalizeSeries('2026-06-05', null, weekly('2020-01-01', [5]))).toMatchObject({ day: '2026-06-05', endDay: null, repeat: { anchor: '2026-06-05', weekdays: [5] } });
  });
});

describe('shiftRule', () => {
  it('wraps weekdays both ways', () => {
    expect(shiftRule(weekly('2026-06-05', [5, 6]), 2, '2026-06-07')).toMatchObject({ weekdays: [0, 1], anchor: '2026-06-07' });
    expect(shiftRule(weekly('2026-06-07', [0]), -1, '2026-06-06')).toMatchObject({ weekdays: [6] });
  });
  it('follows the new day of the month and keeps "last" only on a last day', () => {
    const last: Rule = { mode: 'schedule', every: 1, unit: 'month', monthDay: 'last', anchor: '2026-01-31' };
    expect(shiftRule(last, 28, '2026-02-28').monthDay).toBe('last');
    expect(shiftRule(last, -1, '2026-01-30').monthDay).toBe(30);
    expect(shiftRule({ ...last, monthDay: 15 }, 3, '2026-06-18').monthDay).toBe(18);
  });
});

describe('planPatternChange', () => {
  const ev = event('s', { day: '2026-06-05', repeat: weekly('2026-06-05', [5]) });
  const own = [exception('s', '2026-06-12', { start: '18:00' }), exception('s', '2026-06-26', {}, { cancelled: true }), exception('x', '2026-06-26', {}, { cancelled: true })];
  const before = '2026-06-01';
  const running = '2026-06-16';
  it('changes only the end date in place and keeps one-day changes', () => {
    const p = planPatternChange(ev, own, { occDay: '2026-06-19', day: '2026-06-19', endDay: null, repeat: weekly('2026-06-05', [5], 1, '2026-09-01') }, running);
    expect(p).toMatchObject({ mode: 'place', day: '2026-06-05', resets: [], repeat: { until: '2026-09-01', anchor: '2026-06-05' } });
  });
  it('shifts a series that has not started in place', () => {
    const p = planPatternChange(ev, own, { occDay: '2026-06-12', day: '2026-06-13', endDay: null, repeat: weekly('2026-06-06', [6]) }, before);
    expect(p).toMatchObject({ mode: 'place', day: '2026-06-06', repeat: { weekdays: [6], anchor: '2026-06-06' }, resets: ['s.2026-06-12', 's.2026-06-26'] });
  });
  it('splits a running series, leaving the past where it was', () => {
    const p = planPatternChange(ev, own, { occDay: '2026-06-26', day: '2026-06-27', endDay: null, repeat: weekly('2026-06-06', [6]) }, running);
    expect(p).toMatchObject({ mode: 'split', until: '2026-06-18', day: '2026-06-20', repeat: { weekdays: [6], anchor: '2026-06-20' }, resets: ['s.2026-06-26'] });
    if (p.mode !== 'split') throw new Error('expected a split');
    const old = event('s', { day: '2026-06-05', repeat: { ...weekly('2026-06-05', [5]), until: p.until } });
    expect(days(expand([old], own, '2026-06-01', '2026-07-30'))).toEqual(['2026-06-05', '2026-06-12']);
  });
  it('splits for a new rhythm, keeping the span', () => {
    const p = planPatternChange(ev, [], { occDay: '2026-06-19', day: '2026-06-19', endDay: '2026-06-20', repeat: weekly('2026-06-05', [5], 2) }, running);
    expect(p).toMatchObject({ mode: 'split', day: '2026-06-19', endDay: '2026-06-20', repeat: { every: 2, anchor: '2026-06-19' } });
  });
  it('turns Never into a single plan on the opened day, or the next one when that day is past', () => {
    const never = (occDay: string, today: string) => planPatternChange(ev, [], { occDay, day: occDay, endDay: null, repeat: null }, today);
    expect(never('2026-06-12', before)).toEqual({ mode: 'place', day: '2026-06-12', endDay: null, repeat: null, resets: [] });
    expect(never('2026-07-03', running)).toMatchObject({ mode: 'split', until: '2026-06-18', day: '2026-07-03', repeat: null });
    expect(never('2026-06-05', running)).toMatchObject({ mode: 'split', day: '2026-06-19', repeat: null });
  });
  it('never plans a day that has gone', () => {
    // Tuesday the 16th: Fridays become Mondays from the opened day on. Monday the 15th is over, so it starts on the 22nd.
    const weekdays = planPatternChange(ev, [], { occDay: '2026-06-19', day: '2026-06-15', endDay: null, repeat: weekly('2026-06-01', [1]) }, running);
    expect(weekdays).toMatchObject({ mode: 'split', until: '2026-06-18', day: '2026-06-22', repeat: { weekdays: [1], anchor: '2026-06-22' } });
    const fortnight = planPatternChange(ev, [], { occDay: '2026-06-19', day: '2026-06-15', endDay: '2026-06-16', repeat: weekly('2026-06-01', [1], 2) }, running);
    expect(fortnight).toMatchObject({ mode: 'split', day: '2026-06-29', endDay: '2026-06-30', repeat: { every: 2, anchor: '2026-06-29' } });
    const m: Rule = { mode: 'schedule', every: 1, unit: 'month', monthDay: 20, anchor: '2026-05-20' };
    const monthly = planPatternChange(event('m', { day: '2026-05-20', repeat: m }), [], { occDay: '2026-06-20', day: '2026-06-02', endDay: null, repeat: { ...m, monthDay: 2, anchor: '2026-05-02' } }, running);
    expect(monthly).toMatchObject({ mode: 'split', day: '2026-07-02' });
    const early = planPatternChange(event('s', { day: '2026-06-19', repeat: weekly('2026-06-19', [5]) }), [], { occDay: '2026-06-19', day: '2026-06-15', endDay: null, repeat: weekly('2026-06-15', [1]) }, running);
    expect(early).toMatchObject({ mode: 'place', day: '2026-06-22' });
    const once = planPatternChange(ev, [], { occDay: '2026-06-05', day: '2026-06-02', endDay: null, repeat: null }, running);
    expect(once).toMatchObject({ mode: 'split', day: '2026-06-16', repeat: null });
  });
  it('leaves today alone once you both said yes to it', () => {
    const yes = [exception('s', '2026-06-12', {}, { happenedAt: 5 })];
    const change = (list: typeof yes) => planPatternChange(ev, list, { occDay: '2026-06-12', day: '2026-06-13', endDay: null, repeat: weekly('2026-06-06', [6]) }, '2026-06-12');
    expect(change([])).toMatchObject({ mode: 'split', until: '2026-06-11', day: '2026-06-13' });
    expect(change(yes)).toMatchObject({ mode: 'split', until: '2026-06-18', day: '2026-06-20', resets: [] });
  });
  it('has nothing to move once a series is over', () => {
    const over = event('s', { day: '2026-06-05', repeat: weekly('2026-06-05', [5], 1, '2026-06-12') });
    expect(planPatternChange(over, [], { occDay: '2026-06-12', day: '2026-06-13', endDay: null, repeat: weekly('2026-06-06', [6]) }, running)).toEqual({ mode: 'finished' });
  });
  it('compares patterns without their anchor or end', () => {
    expect(samePattern(weekly('2026-06-05', [5]), weekly('2020-01-03', [5], 1, '2027-01-01'))).toBe(true);
    expect(samePattern(weekly('2026-06-05', [5]), weekly('2026-06-05', [5], 2))).toBe(false);
    expect(samePattern(null, undefined)).toBe(true);
  });
});

describe('a rule rarer than once a year', () => {
  it('still finds its first day', () => {
    const rare: Rule = { mode: 'schedule', every: 18, unit: 'month', monthDay: 1, anchor: '2026-06-15' };
    const s = normalizeSeries('2026-06-15', null, rare)!;
    expect(s.day > '2026-06-15').toBe(true);
    expect(s.repeat).toMatchObject({ anchor: s.day, every: 18 });
    expect(nextOccDay(event('r', { day: s.day, repeat: s.repeat }), [], '2026-06-01')).toBe(s.day);
  });
});

describe('a rule that ends too soon', () => {
  it('has no first day, and a series cannot take it', () => {
    expect(normalizeSeries('2026-06-02', null, weekly('2026-06-02', [5], 1, '2026-06-04'))).toBeNull();
    const ev = event('s', { day: '2026-06-05', repeat: weekly('2026-06-05', [5]) });
    const change = (today: string) => planPatternChange(ev, [], { occDay: '2026-06-19', day: '2026-06-20', endDay: null, repeat: weekly('2026-06-06', [1], 1, '2026-06-07') }, today);
    expect(change('2026-06-16')).toEqual({ mode: 'empty' });
    expect(change('2026-06-01')).toEqual({ mode: 'empty' });
  });
});
