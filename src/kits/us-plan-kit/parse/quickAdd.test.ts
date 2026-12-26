import { describe, expect, it } from 'vitest';
import type { QuickAddContext, QuickAddResult } from '../types';
import { MONTHS, UNIT_WORDS, WEEKDAY_FULL, WEEKDAY_SHORT } from './lexicon';
import { parseQuickAdd, resolveListHint } from './quickAdd';

type Mode = QuickAddContext['mode'];
type Want = Partial<Omit<QuickAddResult, 'raw' | 'tokens'>>;
type Row = [mode: Mode, input: string, want: Want | null, ctx?: Partial<QuickAddContext>];

const base: Omit<QuickAddContext, 'mode'> = {
  today: '2027-01-13', me: 'A', partner: 'B', names: { me: 'Alex', partner: 'Sam' }, weekStartsOn: 1,
};
const parse = (mode: Mode, input: string, over: Partial<QuickAddContext> = {}) => parseQuickAdd(input, { ...base, mode, ...over });

const week = (weekdays: number[], anchor: string, every = 1) => ({ mode: 'schedule' as const, every, unit: 'week' as const, weekdays, anchor });
const days = (every: number, anchor: string) => ({ mode: 'schedule' as const, every, unit: 'day' as const, anchor });
const month = (monthDay: number | 'last', anchor: string, every = 1) => ({ mode: 'schedule' as const, every, unit: 'month' as const, monthDay, anchor });
const year = (anchor: string, every = 1) => ({ mode: 'schedule' as const, every, unit: 'year' as const, anchor });
const done = (every: number, unit: 'day' | 'week' | 'month') => ({ mode: 'after-done' as const, every, unit });
const T = '2027-01-13';

// null = nothing recognised: no tokens, and the title is the input.
const SPEC_ROWS: Row[] = [
  ['item', '2 lemons', { title: 'lemons', qty: 2 }],
  ['item', 'lemons x2', { title: 'lemons', qty: 2 }],
  ['item', '2x lemons', { title: 'lemons', qty: 2 }],
  ['item', '500g mince', { title: 'mince', qty: 500, unit: 'g' }],
  ['item', '1,5 l milk', { title: 'milk', qty: 1.5, unit: 'l' }],
  ['item', 'flour 2kg', { title: 'flour', qty: 2, unit: 'kg' }],
  ['item', '2 cans of tomatoes', { title: 'tomatoes', qty: 2, unit: 'can' }],
  ['item', '1 can opener', { title: 'can opener', qty: 1 }],
  ['item', '2 bottle brushes', { title: 'bottle brushes', qty: 2 }],
  ['item', '7up', null],
  ['item', '2% milk', null],
  ['item', '3-ply tissues', null],
  ['item', 'formula 1 magazine', null],
  ['item', '5 spice powder', null],
  ['item', 'eggs 12', null],
  ['item', 'gauze 4x4', null],
  ['item', 'sun dried tomatoes', null],
  ['item', 'fish fri', null],
  ['item', 'oat milk @sam', { title: 'oat milk', who: 'B' }],
  ['item', 'candles #party', { title: 'candles', listHint: 'party' }],
  ['item', 'apartment #4 key', null],
  ['item', 'lemons (unwaxed)', { title: 'lemons', note: 'unwaxed' }],
  ['item', '2 lemons @us #groceries (for the cake)', { title: 'lemons', qty: 2, who: 'both', listHint: 'grocery', note: 'for the cake' }],
  ['item', 'email a@b.co', null],
  ['todo', '2 lemons', null],
  ['todo', 'bins every thu', { title: 'bins', repeat: week([4], '2027-01-14'), day: '2027-01-14' }],
  ['todo', 'sheets every 2 weeks after done', { title: 'sheets', repeat: done(2, 'week'), day: T }],
  ['todo', 'water plants 10 days after done', { title: 'water plants', repeat: done(10, 'day'), day: T }],
  ['todo', 'call mum tomorrow', { title: 'call mum', day: '2027-01-14' }],
  ['todo', 'dentist fri 3pm', { title: 'dentist', day: '2027-01-15', time: '15:00' }],
  ['todo', 'book flights by fri', { title: 'book flights', day: '2027-01-15' }],
  ['todo', 'pay rent every month on the 1st', { title: 'pay rent', repeat: month(1, '2027-02-01'), day: '2027-02-01' }],
  ['todo', 'backup every last day', { title: 'backup', repeat: month('last', '2027-01-31'), day: '2027-01-31' }],
  ['todo', 'gym every mon wed fri', { title: 'gym', repeat: week([1, 3, 5], T), day: T }],
  ['todo', 'recycling every other tue', { title: 'recycling', repeat: week([2], '2027-01-19', 2), day: '2027-01-19' }],
  ['todo', 'passport renewal 12 mar', { title: 'passport renewal', day: '2027-03-12' }],
  ['todo', 'taxes 5 jan', { title: 'taxes', day: '2028-01-05' }],
  ['todo', 'stretch daily until 30 jun', { title: 'stretch', repeat: { ...days(1, T), until: '2027-06-30' }, day: T }],
  ['todo', 'gift every year on 12 mar', { title: 'gift', repeat: year('2027-03-12'), day: '2027-03-12' }],
  ['todo', 'inspection next week', { title: 'inspection', day: '2027-01-18' }],
  ['todo', 'haircut next fri', { title: 'haircut', day: '2027-01-22' }],
  ['todo', 'tidy desk this weekend', { title: 'tidy desk', day: '2027-01-16' }],
  ['todo', 'call sam in 3 days', { title: 'call sam', day: '2027-01-16' }],
  ['todo', 'invoice on the 31st', { title: 'invoice', day: '2027-01-31' }],
  ['todo', 'renew 2027-02-01', { title: 'renew', day: '2027-02-01' }],
  ['todo', 'meds at 8', { title: 'meds', time: '08:00', day: T }],
  ['todo', 'meds at 8', { title: 'meds', time: '08:00', day: '2027-01-14' }, { nowTime: '09:30' }],
  ['todo', '@sam call plumber tmrw 9am', { title: 'call plumber', who: 'B', day: '2027-01-14', time: '09:00' }],
  ['todo', 'tomorrow', { title: '', day: '2027-01-14' }],
  ['todo', 'buy sun cream', null],
  ['todo', 'sun cream', null],
  ['todo', 'update sat nav', null],
  ['todo', 'may need milk', null],
  ['todo', 'march for science poster', null],
  ['todo', '12th birthday card', null],
  ['todo', 'top 10 list', null],
  ['todo', '24/7 pharmacy number', null],
  ['todo', 'run 5k', null],
  ['todo', 'everyday tasks', null],
  ['todo', 'sunday roast shopping', { title: 'roast shopping', day: '2027-01-17' }],
  ['todo', 'sunday roast shopping', null, { literal: ['sunday'] }],
  ['event', 'fri 7pm dinner', { title: 'dinner', day: '2027-01-15', time: '19:00' }],
  ['event', 'dinner 7-9pm', { title: 'dinner', day: T, time: '19:00', minutes: 120 }],
  ['event', 'brunch sat 11-1pm', { title: 'brunch', day: '2027-01-16', time: '11:00', minutes: 120 }],
  ['event', 'trip 10am-2pm', { title: 'trip', day: T, time: '10:00', minutes: 240 }],
  ['event', 'movie 7:30', { title: 'movie', day: T, time: '19:30' }],
  ['event', 'standup 07:30', { title: 'standup', day: T, time: '07:30' }],
  ['event', 'lunch noon', { title: 'lunch', day: T, time: '12:00' }],
  ['event', 'afternoon tea sat', { title: 'afternoon tea', day: '2027-01-16' }],
  ['event', 'flight 13pm', null],
  ['event', 'date night every other fri 7pm @us', { title: 'date night', repeat: week([5], '2027-01-15', 2), day: '2027-01-15', time: '19:00', who: 'both' }],
  ['event', 'birthday every 12 mar', { title: 'birthday', repeat: year('2027-03-12'), day: '2027-03-12' }],
  ['event', 'Dinner, then movie fri', { title: 'Dinner, then movie', day: '2027-01-15' }],
];

const MORE_ROWS: Row[] = [
  // quantity
  ['item', '2 x lemons', { title: 'lemons', qty: 2 }],
  ['item', 'lemons × 3', { title: 'lemons', qty: 3 }],
  ['item', 'lemons 2x', { title: 'lemons', qty: 2 }],
  ['item', 'lemons 2 x', { title: 'lemons', qty: 2 }],
  ['item', 'tomatoes x4 @us', { title: 'tomatoes', qty: 4, who: 'both' }],
  ['item', '1.5 kg flour', { title: 'flour', qty: 1.5, unit: 'kg' }],
  ['item', 'flour 2 kg', { title: 'flour', qty: 2, unit: 'kg' }],
  ['item', 'tomatoes 2 cans', { title: 'tomatoes', qty: 2, unit: 'can' }],
  ['item', '1 loaf of bread', { title: 'bread', qty: 1, unit: 'loaf' }],
  ['item', '2 cans', { title: 'cans', qty: 2 }],
  ['item', '2 lemons x3', { title: 'lemons x3', qty: 2 }],
  ['item', '500g', null],
  ['item', '0 lemons', null],
  ['item', '12345 lemons', null],
  ['item', '1st aid kit', null],
  ['item', '50/50 mix', null],
  ['item', 'wd 40', null],
  ['item', '7 up', null],
  ['item', '2 lemons', null, { literal: ['2'] }],
  ['item', '500g mince', null, { literal: ['500g'] }],
  ['item', 'coffee beans (the good ones)', { title: 'coffee beans', note: 'the good ones' }],
  ['item', 'cake (a (b))', null],
  ['item', 'cake ( )', null],
  ['item', 'oat milk tomorrow every fri at 8', null],
  // who and list
  ['todo', 'call plumber @me', { title: 'call plumber', who: 'A' }],
  ['todo', 'call plumber @al', { title: 'call plumber', who: 'A' }],
  ['todo', 'call plumber @SAM.', { title: 'call plumber', who: 'B' }],
  ['todo', 'call plumber @s', null],
  ['todo', 'call plumber @robin', null],
  ['todo', 'call plumber @them', { title: 'call plumber', who: 'B' }],
  ['todo', 'call plumber @them', null, { partner: null, names: { me: 'Alex' } }],
  ['todo', 'call plumber @sam', null, { partner: null, names: { me: 'Alex' } }],
  ['todo', 'call plumber @us', { title: 'call plumber', who: 'both' }, { partner: null, names: { me: 'Alex' } }],
  ['todo', 'tape @sam', null, { names: { me: 'Samira', partner: 'Sam' } }],
  ['todo', 'tape @zoe', { title: 'tape', who: 'B' }, { names: { me: 'Alex', partner: 'Zoë' } }],
  ['item', 'tape #weekend-trip', { title: 'tape', listHint: 'weekend trip' }],
  // repeat
  ['todo', 'bins every mon, wed & fri', { title: 'bins', repeat: week([1, 3, 5], T), day: T }],
  ['todo', 'bins every tue/thu', { title: 'bins', repeat: week([2, 4], '2027-01-14'), day: '2027-01-14' }],
  ['todo', 'mop every weekday', { title: 'mop', repeat: week([1, 2, 3, 4, 5], T), day: T }],
  ['todo', 'mop every weekend', { title: 'mop', repeat: week([0, 6], '2027-01-16'), day: '2027-01-16' }],
  ['todo', 'mop every other weekend', { title: 'mop', repeat: week([0, 6], '2027-01-16', 2), day: '2027-01-16' }],
  ['todo', 'mop every 3 days', { title: 'mop', repeat: days(3, T), day: T }],
  ['todo', 'mop every other day', { title: 'mop', repeat: days(2, T), day: T }],
  ['todo', 'rent every 15th', { title: 'rent', repeat: month(15, '2027-01-15'), day: '2027-01-15' }],
  ['todo', 'rent every month on the last day', { title: 'rent', repeat: month('last', '2027-01-31'), day: '2027-01-31' }],
  ['todo', 'filter every 3 months on the 1st', { title: 'filter', repeat: month(1, '2027-02-01', 3), day: '2027-02-01' }],
  ['todo', 'weekly shop', { title: 'shop', repeat: week([3], T), day: T }],
  ['todo', 'the weekly shop', null],
  ['todo', 'shop weekly on sat', { title: 'shop', repeat: week([6], '2027-01-16'), day: '2027-01-16' }],
  ['todo', 'call gran fortnightly', { title: 'call gran', repeat: week([3], T, 2), day: T }],
  ['todo', 'call gran biweekly', { title: 'call gran', repeat: week([3], T, 2), day: T }],
  ['todo', 'budget monthly', { title: 'budget', repeat: month(13, T), day: T }],
  ['todo', 'budget quarterly', { title: 'budget', repeat: month(13, T, 3), day: T }],
  ['todo', 'boiler yearly', { title: 'boiler', repeat: year(T), day: T }],
  ['todo', 'boiler annually', { title: 'boiler', repeat: year(T), day: T }],
  ['todo', 'every time', null],
  ['todo', 'thank every one', null],
  ['todo', "plants every week after it's done", { title: 'plants', repeat: done(1, 'week'), day: T }],
  ['todo', 'bins every thu after done', { title: 'bins', repeat: week([4], '2027-01-14'), day: '2027-01-14' }],
  ['todo', 'bins every thu', null, { literal: ['every thu'] }],
  ['todo', 'mop every week tomorrow', { title: 'mop', repeat: week([4], '2027-01-14'), day: '2027-01-14' }],
  ['todo', 'meds daily at 8', { title: 'meds', repeat: days(1, '2027-01-14'), day: '2027-01-14', time: '08:00' }, { nowTime: '08:00' }],
  ['todo', 'bins every day until 2027-01-20', { title: 'bins', repeat: { ...days(1, T), until: '2027-01-20' }, day: T }],
  // time
  ['todo', 'call 8 pm', { title: 'call', time: '20:00', day: T }],
  ['todo', 'call at 7 p.m.', { title: 'call', time: '19:00', day: T }],
  ['todo', 'call 12am', { title: 'call', time: '00:00', day: T }],
  ['todo', 'call 12pm', { title: 'call', time: '12:00', day: T }],
  ['todo', 'call 4.30pm', { title: 'call', time: '16:30', day: T }],
  ['todo', 'call 21:15', { title: 'call', time: '21:15', day: T }],
  ['todo', 'call by midnight', { title: 'call', time: '00:00', day: T }],
  ['todo', 'midnight snack', null],
  ['todo', 'version 4.30', null],
  ['todo', 'call 25:00', null],
  ['todo', 'call 7:75', null],
  ['todo', 'room 101', null],
  ['todo', 'sell ps5', null],
  ['todo', 'dinner 7-9pm', null],
  ['event', 'dinner 7-9 pm', { title: 'dinner', day: T, time: '19:00', minutes: 120 }],
  ['event', 'show 19:00–21:30', { title: 'show', day: T, time: '19:00', minutes: 150 }],
  ['event', 'party 9pm-1am', { title: 'party', day: T, time: '21:00', minutes: 240 }],
  ['event', 'jazz 11pm-1am', { title: 'jazz', day: T, time: '23:00', minutes: 120 }],
  ['event', 'jazz 11-1am', { title: 'jazz', day: T, time: '23:00', minutes: 120 }],
  ['event', 'shift 22:00-06:00', { title: 'shift', day: T, time: '22:00', minutes: 480 }],
  ['event', 'call 10:30-9:15', { title: 'call', day: T, time: '22:30' }],
  ['event', 'nap 1pm-1pm', { title: 'nap', day: T, time: '13:00' }],
  ['todo', 'party 9pm-1am', null],
  ['event', 'dinner 7-9pm', null, { literal: ['7-9pm'] }],
  ['event', 'score 10-12', null],
  // day
  ['todo', 'fix tap today', { title: 'fix tap', day: T }],
  ['todo', 'film tonight', { title: 'film', day: T }],
  ['todo', 'plan next month', { title: 'plan', day: '2027-02-01' }],
  ['todo', 'plan end of month', { title: 'plan', day: '2027-01-31' }],
  ['todo', 'plan in a week', { title: 'plan', day: '2027-01-20' }],
  ['todo', 'plan in 2 months', { title: 'plan', day: '2027-03-13' }],
  ['todo', 'plan in 2 years', null],
  ['todo', 'form due by 3 feb', { title: 'form', day: '2027-02-03' }],
  ['todo', 'form due on mar 1st', { title: 'form', day: '2027-03-01' }],
  ['todo', 'form 1 mar 2026', { title: 'form', day: '2026-03-01' }],
  ['todo', 'leap 29 feb', { title: 'leap', day: '2028-02-29' }],
  ['todo', 'leap 30 feb', null],
  ['todo', 'inspection next week', { title: 'inspection', day: '2027-01-17' }, { weekStartsOn: 0 }],
  ['todo', 'haircut next fri', { title: 'haircut', day: '2027-01-22' }, { weekStartsOn: 0 }],
  ['todo', 'haircut next sun', { title: 'haircut', day: '2027-01-24' }],
  ['todo', 'haircut next sun', { title: 'haircut', day: '2027-01-17' }, { weekStartsOn: 0 }],
  ['todo', 'tidy weekend', { title: 'tidy', day: '2027-01-17' }, { today: '2027-01-17' }],
  // a weekday together with its written date is one day, and the date decides
  ['event', 'party saturday 6 feb', { title: 'party', day: '2027-02-06' }],
  ['event', 'dentist friday 12 march 3pm', { title: 'dentist', day: '2027-03-12', time: '15:00' }],
  ['event', 'dentist fri 12 mar 3pm', { title: 'dentist', day: '2027-03-12', time: '15:00' }],
  ['event', 'party on saturday, 6 february', { title: 'party', day: '2027-02-06' }],
  ['event', 'sunday 24th jan', { title: '', day: '2027-01-24' }],
  ['event', 'fri 15 jan 7pm dinner', { title: 'dinner', day: '2027-01-15', time: '19:00' }],
  ['event', 'sat 6 feb 7-9pm supper club', { title: 'supper club', day: '2027-02-06', time: '19:00', minutes: 120 }],
  ['event', 'lunch sat feb 6 2027 @us', { title: 'lunch', day: '2027-02-06', who: 'both' }],
  ['event', 'this saturday 6 feb picnic', { title: 'picnic', day: '2027-02-06' }],
  ['event', 'next sat 6 feb picnic', { title: 'picnic', day: '2027-02-06' }],
  ['event', 'dinner sat 7pm 6 feb', { title: 'dinner sat', day: '2027-02-06', time: '19:00' }],
  ['todo', 'form due by fri 2027-03-12', { title: 'form', day: '2027-03-12' }],
  ['todo', 'form monday 12 march', { title: 'form', day: '2027-03-12' }],
  ['todo', 'visit 6 feb, sat', { title: 'visit', day: '2027-02-06' }],
  ['todo', 'visit 6 feb sunday', { title: 'visit sunday', day: '2027-02-06' }],
  ['todo', 'pack 7 feb sun cream', { title: 'pack sun cream', day: '2027-02-07' }],
  ['todo', 'market sat 6th', { title: 'market', day: '2027-02-06' }],
  ['todo', 'market sat the 16th', { title: 'market', day: '2027-01-16' }],
  ['todo', 'friday 12th birthday party', { title: '12th birthday party', day: '2027-01-15' }],
  ['todo', 'market sat 7th', { title: 'market sat 7th' }],
  ['todo', 'call ana friday about 12 march', { title: 'call ana about 12 march', day: '2027-01-15' }],
  ['todo', 'bins every day until sat 6 feb', { title: 'bins', repeat: { ...days(1, T), until: '2027-02-06' }, day: T }],
  ['todo', 'form fri 12 mar', null, { literal: ['fri 12 mar'] }],
  // weekends to come, and days gone by
  ['event', 'cabin next weekend', { title: 'cabin', day: '2027-01-23' }],
  ['event', 'brunch next weekend', { title: 'brunch', day: '2027-01-23' }, { weekStartsOn: 0 }],
  ['event', 'brunch next weekend', { title: 'brunch', day: '2027-01-23' }, { today: '2027-01-16' }],
  ['event', 'brunch next weekend', { title: 'brunch', day: '2027-01-23' }, { today: '2027-01-17', weekStartsOn: 0 }],
  ['todo', 'book by next weekend', { title: 'book', day: '2027-01-23' }],
  ['todo', 'tidy shed on the weekend', { title: 'tidy shed', day: '2027-01-16' }],
  ['todo', 'tidy shed over the weekend', { title: 'tidy shed', day: '2027-01-16' }],
  ['todo', 'trip the weekend after next', null],
  ['todo', 'trip friday after next', null],
  ['todo', 'last weekend photos', null],
  ['todo', 'print past weekend photos', null],
  ['todo', 'last friday notes', null],
  ['todo', 'wed laundry', { title: 'laundry', day: T }],
  ['todo', 'mon cheri card', null],
  ['todo', 'book by fri', null, { literal: ['by fri'] }],
  ['todo', 'split 12/3', null],
  ['todo', 'constructor toString', null],
  ['todo', 'call mum tomorrow.', { title: 'call mum', day: '2027-01-14' }],
];

function check([mode, input, want, over]: Row): void {
  const r = parse(mode, input, over);
  const { raw, tokens, ...got } = r;
  expect(raw).toBe(input);
  expect(got).toEqual(want ?? { title: input });
  if (want === null) expect(tokens).toEqual([]);
  let end = -1;
  for (const t of tokens) {
    expect(t.text).toBe(input.slice(t.start, t.end));
    expect(t.text).not.toBe('');
    expect(t.start).toBeGreaterThan(end);
    end = t.end;
  }
  expect(new Set(tokens.map((t) => t.kind)).size).toBe(tokens.length);
}

describe('parseQuickAdd: the spec table', () => {
  it.each(SPEC_ROWS)('%s: %s', (...row) => check(row));
});

describe('parseQuickAdd: more rows', () => {
  it.each(MORE_ROWS)('%s: %s', (...row) => check(row));
  it('is a big table with plenty of things that must not parse', () => {
    const rows = [...SPEC_ROWS, ...MORE_ROWS];
    expect(rows.length).toBeGreaterThanOrEqual(80);
    expect(rows.filter((r) => r[2] === null).length).toBeGreaterThanOrEqual(15);
  });
});

describe('parseQuickAdd: every word it knows', () => {
  it.each(Object.entries({ ...WEEKDAY_SHORT, ...WEEKDAY_FULL }))('weekday %s', (word, wd) => {
    const want = `2027-01-${String(13 + ((wd - 3 + 7) % 7)).padStart(2, '0')}`;
    expect(parse('todo', `thing ${word}`)).toMatchObject({ title: 'thing', day: want });
    expect(parse('todo', `thing every ${word.toUpperCase()}`).repeat).toEqual(week([wd], want));
  });
  it.each(Object.entries(MONTHS))('month %s', (word, m) => {
    expect(parse('todo', `thing 20 ${word}`).day).toBe(`2027-${String(m).padStart(2, '0')}-20`);
    expect(parse('todo', `${word} thing`).tokens).toEqual([]);
  });
  it.each(Object.entries(UNIT_WORDS))('unit %s', (word, { unit }) => {
    expect(parse('item', `3 ${word} of stuff`)).toMatchObject({ title: 'stuff', qty: 3, unit });
  });
});

describe('parseQuickAdd: token ranges', () => {
  const ranges: [Mode, string, [string, number, number, string][]][] = [
    ['event', 'fri 7pm dinner', [['day', 0, 3, 'fri'], ['time', 4, 7, '7pm']]],
    ['item', '2 lemons', [['qty', 0, 1, '2']]],
    ['item', '2 cans of tomatoes', [['qty', 0, 9, '2 cans of']]],
    ['item', 'flour 2 kg', [['qty', 6, 10, '2 kg']]],
    ['item', 'lemons (unwaxed)', [['note', 7, 16, '(unwaxed)']]],
    ['item', 'candles #party', [['list', 8, 14, '#party']]],
    ['todo', 'bins every thu', [['repeat', 5, 14, 'every thu']]],
    ['todo', 'book flights by fri', [['day', 13, 19, 'by fri']]],
    ['todo', 'meds at 8', [['time', 5, 9, 'at 8']]],
    ['todo', '@sam call plumber tmrw 9am', [['who', 0, 4, '@sam'], ['day', 18, 22, 'tmrw'], ['time', 23, 26, '9am']]],
    ['todo', 'call mum tomorrow!', [['day', 9, 17, 'tomorrow']]],
    ['event', 'party on saturday, 6 february', [['day', 6, 29, 'on saturday, 6 february']]],
    ['event', 'cabin next weekend', [['day', 6, 18, 'next weekend']]],
    ['event', 'date  every other fri, 7pm', [['repeat', 6, 21, 'every other fri'], ['time', 23, 26, '7pm']]],
  ];
  it.each(ranges)('%s: %s', (mode, input, want) => {
    expect(parse(mode, input).tokens.map((t) => [t.kind, t.start, t.end, t.text])).toEqual(want);
  });
});

describe('resolveListHint', () => {
  const lists = [{ id: 'g', name: 'Groceries' }, { id: 'w', name: 'Weekend trip' }, { id: 'p', name: 'Party' }, { id: 'q', name: 'Party food' }];
  it('takes the exact name first, then a single prefix', () => {
    expect(resolveListHint('grocery', lists)).toBe('g');
    expect(resolveListHint('gro', lists)).toBe('g');
    expect(resolveListHint('weekend trip', lists)).toBe('w');
    expect(resolveListHint('party', lists)).toBe('p');
    expect(resolveListHint('par', lists)).toBeNull();
    expect(resolveListHint('nope', lists)).toBeNull();
    expect(resolveListHint('', lists)).toBeNull();
  });
});
