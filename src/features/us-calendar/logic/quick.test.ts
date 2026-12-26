import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '@/kits/us-plan-kit';
import type { Row, SomedayIdea } from '../model';
import { fromQuickAdd, ideaNamed, suggest } from './quick';
import { ME, YOU, event } from './testkit';

const TODAY = '2026-06-10'; // a Wednesday
const ctx = { day: '2026-06-20', tz: 'Europe/Berlin', defaultRemind: 60 };
const read = (line: string, c = ctx) =>
  fromQuickAdd(parseQuickAdd(line, { today: TODAY, me: ME, partner: YOU, mode: 'event', weekStartsOn: 1, names: { me: 'Ana', partner: 'Ben' } }), c);
const idea = (id: string, title: string): Row<SomedayIdea> => ({ id, data: { v: 1, title, pos: id, addedBy: ME } });

describe('fromQuickAdd', () => {
  it('reads a timed line with an owner', () => {
    expect(read('fri 7pm dinner @us')).toEqual({
      type: 'event', data: { v: 1, title: 'dinner', kind: 'plain', who: 'both', allDay: false, day: '2026-06-12', start: '19:00', tz: 'Europe/Berlin', remind: [60] },
    });
    expect(read('tue 9:30 dentist @me')).toMatchObject({ data: { who: ME, day: '2026-06-16', start: '09:30' } });
  });
  it('makes an all-day plan without a time, on the given day without a day', () => {
    expect(read('sat picnic')).toMatchObject({ data: { allDay: true, day: '2026-06-13', who: 'both' } });
    const bare = read('picnic');
    expect(bare).toMatchObject({ data: { allDay: true, day: '2026-06-20' } });
    expect(bare).not.toHaveProperty('data.remind');
  });
  it('sends #someday to the tray and drops the day', () => {
    expect(read('weekend away #someday')).toEqual({ type: 'idea', title: 'weekend away' });
    expect(read('sat swim #someday')).toMatchObject({ type: 'idea', title: 'swim' });
  });
  it('anchors a repeat on its first real day', () => {
    expect(read('bins every thu')).toMatchObject({ data: { day: '2026-06-11', repeat: { anchor: '2026-06-11', weekdays: [4], unit: 'week' } } });
  });
  it('ignores a repeat after done', () => {
    const r = parseQuickAdd('water plants', { today: TODAY, me: ME, partner: YOU, mode: 'event', weekStartsOn: 1 });
    expect(fromQuickAdd({ ...r, repeat: { mode: 'after-done', every: 2, unit: 'week' } }, ctx)).not.toHaveProperty('data.repeat');
  });
  it('keeps a note, a duration, and no reminder when the default is none', () => {
    const r = parseQuickAdd('x', { today: TODAY, me: ME, partner: YOU, mode: 'event', weekStartsOn: 1 });
    const out = fromQuickAdd({ ...r, title: 'Film', time: '20:00', minutes: 90, note: 'row 4' }, { ...ctx, defaultRemind: null });
    expect(out).toMatchObject({ data: { notes: 'row 4', start: '20:00', end: '21:30' } });
    expect(out).not.toHaveProperty('data.remind');
  });
  it('ends on the next day when it runs past midnight, also in a series', () => {
    expect(read('fri 11pm-1am jazz')).toMatchObject({ data: { day: '2026-06-12', start: '23:00', end: '01:00', endDay: '2026-06-13' } });
    expect(read('jazz 11pm-1am every fri')).toMatchObject({ data: { day: '2026-06-12', endDay: '2026-06-13', end: '01:00', repeat: { anchor: '2026-06-12' } } });
    expect(read('fri 7pm-9pm film')).not.toHaveProperty('data.endDay');
  });
  it('adds nothing without a title', () => expect(read('sat 7pm')).toBeNull());
});

describe('suggest', () => {
  const ideas = [idea('1', 'Picnic by the lake'), idea('2', 'Pottery class')];
  const events = [event('a', { day: '2026-06-01', title: 'Picnic with Mo' }), event('b', { day: '2026-05-01', title: 'picnic with mo' }), event('c', { day: '2025-01-01', title: 'Picnic of old' })];
  it('offers the tray first, then recent titles once', () => {
    expect(suggest('PIC', ideas, events, TODAY)).toEqual([
      { label: 'Picnic by the lake', hint: 'from Someday', ideaId: '1' }, { label: 'Picnic with Mo', hint: 'again' },
    ]);
  });
  it('matches the start of any word, from two letters, at most five', () => {
    expect(suggest('la', ideas, [], TODAY)).toHaveLength(1);
    expect(suggest('p', ideas, events, TODAY)).toEqual([]);
    expect(suggest('pl', Array.from({ length: 9 }, (_, i) => idea(String(i), `Plan ${i}`)), [], TODAY)).toHaveLength(5);
  });
  it('knows the idea a title stands for', () => {
    expect(ideaNamed('pottery class', ideas)?.id).toBe('2');
    expect(ideaNamed('pottery', ideas)).toBeUndefined();
  });
});
