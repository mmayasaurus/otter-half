import { describe, expect, it } from 'vitest';
import { dayLabel, endOf, ghostKinds, listLabel, minutesBetween, qtyLabel, readPiece, reanchor, spokenDay, spokenRepeat } from './barModel';
import { PLACEHOLDERS } from './copy';
import { parseQuickAdd } from './parse/quickAdd';
import type { QuickAddContext, RepeatRule } from './types';

// Wednesday
const TODAY = '2027-01-13';
const ctx = (mode: QuickAddContext['mode'], more: Partial<QuickAddContext> = {}): QuickAddContext => ({
  today: TODAY, me: 'A', partner: 'S', mode, weekStartsOn: 1, names: { me: 'Alex', partner: 'Sam' }, nowTime: '12:00', ...more,
});
const weekly = (anchor: string, weekday: number): RepeatRule => ({ mode: 'schedule', every: 1, unit: 'week', weekdays: [weekday], anchor });

describe('readPiece', () => {
  it('without chips by hand it is the plain parse', () => {
    for (const s of ['fri 7pm dinner', 'bins every thu', 'dinner 9am', '']) {
      expect(readPiece(s, ctx('event')).result).toEqual(parseQuickAdd(s, ctx('event')));
    }
  });
  it('a chip set by hand beats the words, a default does not', () => {
    const c = ctx('event');
    expect(readPiece('fri dinner', c, { day: '2027-02-01' }).result).toMatchObject({ title: 'dinner', day: '2027-02-01' });
    expect(readPiece('fri dinner', c, {}, { day: '2027-02-01' }).result.day).toBe('2027-01-15');
    expect(readPiece('dinner', c, {}, { day: '2027-02-01' }).result.day).toBe('2027-02-01');
    expect(readPiece('dinner', c, { day: null }, { day: '2027-02-01' }).result.day).toBeUndefined();
  });
  it('keeps the typed token next to an override', () => {
    const { chips, result } = readPiece('fri dinner', ctx('event'), { day: '2027-02-01' });
    expect(chips).toEqual([{ kind: 'day', typed: true, text: 'fri' }]);
    expect(result.tokens).toHaveLength(1);
  });
  it('a time by hand means today, or tomorrow once it has passed', () => {
    expect(readPiece('dinner', ctx('event'), { time: { time: '19:00' } }).result).toMatchObject({ day: TODAY, time: '19:00' });
    expect(readPiece('dinner', ctx('event'), { time: { time: '09:00' } }).result.day).toBe('2027-01-14');
    expect(readPiece('fri dinner', ctx('event'), { time: { time: '09:00' } }).result.day).toBe('2027-01-15');
  });
  it('a repeat by hand sets the day to its first occurrence', () => {
    const rule = weekly('2027-01-14', 4);
    expect(readPiece('bins', ctx('todo'), { repeat: { rule, from: TODAY } }).result).toMatchObject({ day: '2027-01-14', repeat: rule });
  });
  it('changing the day afterwards moves the repeat along', () => {
    const set = { repeat: { rule: weekly(TODAY, 3), from: TODAY }, day: '2027-01-16' };
    expect(readPiece('bins', ctx('todo'), set).result).toMatchObject({ day: '2027-01-16', repeat: weekly('2027-01-16', 6) });
  });
  it('a typed repeat counts from the day picked by hand', () => {
    const { result } = readPiece('sheets every 2 weeks', ctx('todo'), { day: '2027-01-15' });
    expect(result).toMatchObject({ day: '2027-01-15', repeat: { every: 2, weekdays: [5], anchor: '2027-01-15' } });
  });
  it('an after-done repeat starts today', () => {
    const rule: RepeatRule = { mode: 'after-done', every: 3, unit: 'day' };
    expect(readPiece('water ferns', ctx('todo'), { repeat: { rule, from: TODAY } }).result).toMatchObject({ day: TODAY, repeat: rule });
  });
  it('a unit taken off in the editor is gone', () => {
    expect(readPiece('500g pasta', ctx('item'), { qty: { qty: 3 } }).result).toMatchObject({ title: 'pasta', qty: 3 });
    expect(readPiece('500g pasta', ctx('item'), { qty: { qty: 3 } }).result.unit).toBeUndefined();
  });
});

describe('reanchor', () => {
  it('keeps several weekdays and starts at the next one', () => {
    const rule: RepeatRule = { mode: 'schedule', every: 1, unit: 'week', weekdays: [1, 4], anchor: '2027-01-14' };
    expect(reanchor(rule, '2027-01-15')).toEqual({ ...rule, anchor: '2027-01-18' });
  });
  it('a monthly rule follows its own day only', () => {
    const own: RepeatRule = { mode: 'schedule', every: 1, unit: 'month', monthDay: 14, anchor: '2027-01-14' };
    expect(reanchor(own, '2027-02-03')).toMatchObject({ monthDay: 3, anchor: '2027-02-03' });
    expect(reanchor({ ...own, monthDay: 'last' }, '2027-02-03')).toMatchObject({ monthDay: 'last', anchor: '2027-02-28' });
  });
});

describe('wording', () => {
  it('names days the way people do', () => {
    expect(['2027-01-13', '2027-01-14', '2027-01-15', '2028-01-15', '2026-12-31'].map((d) => dayLabel(d, TODAY)))
      .toEqual(['Today', 'Tomorrow', 'Fri 15 Jan', 'Sat 15 Jan 2028', 'Thu 31 Dec 2026']);
    expect(spokenDay('2027-01-15')).toBe('Friday 15 January');
    expect(spokenRepeat(weekly('2027-01-14', 4))).toBe('every week on Thursday');
  });
  it('quantities, lists and times', () => {
    expect([qtyLabel(2), qtyLabel(500, 'g')]).toEqual(['×2', '500 g']);
    const lists = [{ id: '1', name: 'Groceries' }];
    expect([listLabel('gro', lists), listLabel('hard', lists)]).toEqual(['Groceries', 'hard?']);
    expect([minutesBetween('10:00', '12:30'), minutesBetween('23:00', '01:00'), minutesBetween('10:00', '10:00')]).toEqual([150, 120, null]);
    expect(endOf('23:00', 120)).toBe('01:00');
  });
  it('offers only what the mode allows and the line lacks', () => {
    expect(ghostKinds('item', [], 1)).toEqual(['qty', 'who', 'note']);
    expect(ghostKinds('todo', ['day'], 2)).toEqual(['repeat', 'who', 'list']);
    expect(ghostKinds('event', ['time'], 5)).toEqual(['day', 'repeat', 'who']);
  });
  it('every placeholder that shows a shortcut parses the way it reads', () => {
    const read = (mode: QuickAddContext['mode']) => PLACEHOLDERS[mode].map((p) => {
      const r = parseQuickAdd(p, ctx(mode));
      return `${r.title}|${r.tokens.map((t) => t.kind).join('+')}`;
    });
    expect(read('item').slice(0, 5)).toEqual(['oat milk|', 'lemons|qty', 'coffee beans|note', 'tomatoes|qty+who', 'pasta|qty']);
    expect(read('todo')).toEqual(['bins|repeat', 'call the vet|day', 'sheets|repeat', 'book flights|day', 'fix the wobbly shelf|who', 'water the ferns|repeat']);
    expect(read('event')).toEqual(['dinner|day+time', 'market|day+time', 'movie night|repeat', 'picnic|day+who', 'dentist|day+time', 'long walk|day+time']);
  });
});
