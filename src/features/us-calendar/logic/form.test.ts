import { describe, expect, it } from 'vitest';
import {
  blankForm, checkForm, formOf, formOfHandoff, sameForm, toEvent, toFace, toFields, toPlan, toggleRemind, withAllDay, withDay, withEnd, withEndDay, withKind, withStart, withWrap,
  type FormCtx,
} from './form';
import { publicDoc } from '../data/surprise';
import { ME, YOU, occ, weekly } from './testkit';

const C: FormCtx = { me: ME, today: '2026-06-10', nowClock: '15:20', tz: 'Europe/Berlin', defaultRemind: 60 };
const NY = 'America/New_York';
const F = { ...blankForm(C, '2026-06-13'), title: 'Dinner' };

describe('a new plan', () => {
  it('starts ours, timed, with my reminder', () => {
    expect(F).toMatchObject({ who: 'both', allDay: false, start: '19:00', end: null, remind: [60], tz: 'Europe/Berlin' });
    expect(blankForm(C).start).toBe('16:00');
    expect(blankForm({ ...C, defaultRemind: null }).remind).toEqual([]);
  });
  it('needs a name and a day', () => {
    expect(checkForm({ ...F, title: '  ' })?.field).toBe('title');
    expect(checkForm(withDay(F, ''))?.field).toBe('day');
    expect(checkForm(F)).toBeNull();
  });
});

describe('times', () => {
  it('reads an early end as the next day, and takes that back', () => {
    const late = withEnd(F, '01:00', C, null);
    expect(late).toMatchObject({ endDay: '2026-06-14', overnight: true });
    expect(checkForm(late)).toBeNull();
    expect(withEnd(late, '22:00', C, null)).toMatchObject({ endDay: null, overnight: false });
    expect(withEnd(late, null, C, null).endDay).toBeNull();
  });
  it('moves the end along with the start', () => {
    expect(withStart(withEnd(F, '21:00', C, null), '18:00', C, null)).toMatchObject({ start: '18:00', end: '20:00' });
    expect(withStart(withEnd(F, '21:00', C, null), '23:30', C, null).endDay).toBeNull();
  });
  it('keeps the partner clock when that is the one in use', () => {
    expect(withStart({ ...F, tz: NY }, '18:00', C, NY).tz).toBe(NY);
    expect(withStart({ ...F, tz: 'Asia/Tokyo' }, '18:00', C, NY).tz).toBe('Europe/Berlin');
  });
  it('checks spans', () => {
    expect(checkForm(withEndDay(F, '2026-06-12'))?.field).toBe('endDay');
    expect(checkForm(withEndDay(F, '2026-08-11'))).toBeNull();
    expect(checkForm(withEndDay(F, '2026-08-12'))?.field).toBe('endDay');
    expect(withEndDay(F, '2026-06-13').endDay).toBeNull();
  });
  it('drops clock parts for all day and maps reminders', () => {
    const f = withAllDay({ ...withEnd(F, '01:00', C, null), remind: [10, 60, 1440] }, true, C);
    expect(f).toMatchObject({ allDay: true, endDay: null, remind: [0, 1440] });
    expect(toFields(f)).toMatchObject({ start: null, end: null, tz: null });
    expect(withAllDay(f, false, C)).toMatchObject({ start: '19:00', remind: [60] });
  });
});

describe('kinds, days and reminders', () => {
  it('makes a date night ours and a trip all day', () => {
    expect(withKind({ ...F, who: ME }, 'date', C).who).toBe('both');
    expect(withKind(F, 'trip', C).allDay).toBe(true);
  });
  it('moves the end day and the rhythm with the day', () => {
    const f = { ...withEndDay(F, '2026-06-15'), repeat: weekly('2026-06-13', [6]) };
    expect(withDay(f, '2026-06-14')).toMatchObject({ endDay: '2026-06-16', repeat: { weekdays: [0], anchor: '2026-06-14' } });
    expect(checkForm({ ...f, endDay: null, repeat: weekly('2026-06-13', [6], 1, '2026-06-01') })?.reason).toBe('That ends before the first one.');
  });
  it('allows three reminders', () => {
    const f = [0, 10, 30, 120].reduce(toggleRemind, { ...F, remind: [] as number[] });
    expect(f.remind).toEqual([0, 10, 30]);
    expect(toggleRemind(f, 10).remind).toEqual([0, 30]);
  });
  it('comes back unchanged from an occurrence', () => {
    const o = occ('a', { day: '2026-06-13', title: 'Dinner', start: '19:00', end: '21:00', tz: NY, place: 'Luca', remind: [60], who: YOU });
    const f = formOf(o, null, C);
    expect(toFields(f)).toMatchObject({ title: 'Dinner', who: YOU, tz: NY, place: 'Luca', remind: [60], remindWho: null, endDay: null });
    expect(sameForm(f, formOf(o, null, C))).toBe(true);
  });
});

describe('handoffs', () => {
  it('fills in what came along; minutes are a duration', () => {
    expect(formOfHandoff({ title: 'Film', day: '2026-06-20', kind: 'date', minutes: 90 }, C)).toMatchObject({ kind: 'date', who: 'both', day: '2026-06-20', start: '19:00', end: '20:30' });
    expect(formOfHandoff({ title: 'x'.repeat(120), kind: 'trip', minutes: 90 }, C)).toMatchObject({ day: '', allDay: true, end: null, title: 'x'.repeat(80) });
    expect(formOfHandoff({ title: 'Late', day: '2026-06-20', minutes: 600, kind: 'other' }, C)).toMatchObject({ kind: 'plain', end: '23:55' });
  });
});

describe('surprises', () => {
  const f = { ...withWrap({ ...F, place: 'The old pier', notes: 'Bring lanterns', kind: 'date' as const }, true) };
  it('widens to two hours and may keep the whole day', () => {
    expect(f.wrap).toMatchObject({ keep: 'hours', start: '19:00', end: '21:00' });
    expect(checkForm({ ...f, wrap: { ...f.wrap!, end: '18:00' } })?.field).toBe('wrap');
    expect(withStart(f, '17:00', C, null).wrap).toMatchObject({ start: '17:00', end: '19:00' });
    expect(withStart({ ...f, wrap: { ...f.wrap!, end: '23:00' } }, '17:00', C, null).wrap).toMatchObject({ start: '19:00', end: '23:00' });
  });
  it('keeps free what the plan takes, in whatever order it is filled in', () => {
    const trip = (g: typeof F) => withEndDay(withKind(g, 'trip', C), '2026-06-15');
    const face = (g: typeof F) => toFace(g);
    expect(trip(withWrap(F, true)).wrap?.keep).toBe('day');
    expect(withWrap(trip(F), true).wrap?.keep).toBe('day');
    expect(face(trip(withWrap(F, true)))).toMatchObject({ keep: 'day', day: '2026-06-13', endDay: '2026-06-15' });
    expect(face(trip(withWrap(F, true)))).toEqual(face(withWrap(trip(F), true)));
    // Back to an evening it asks for the evening again, and what was picked by hand stays.
    expect(withAllDay(withEndDay(trip(withWrap(F, true)), null), false, C).wrap?.keep).toBe('hours');
    const picked = withWrap(F, true);
    expect(trip({ ...picked, wrap: { ...picked.wrap!, keep: 'hours', chosen: true } }).wrap?.keep).toBe('hours');
  });
  it('keeps the evening of a plan that runs past midnight', () => {
    expect(withEnd(withWrap(F, true), '01:00', C, null).wrap).toMatchObject({ keep: 'hours', start: '19:00', end: '23:55' });
  });
  it('puts nothing real into the shared document', () => {
    const shared = JSON.stringify(publicDoc(toFace({ ...f, wrap: { ...f.wrap!, dress: 'cozy', hint: 'eat a light lunch' } }), ME));
    for (const secret of ['Dinner', 'pier', 'lanterns', '"date"']) expect(shared).not.toContain(secret);
    expect(JSON.parse(shared)).toMatchObject({ title: '', kind: 'plain', who: 'both', allDay: false, start: '19:00', end: '21:00', surprise: { by: ME, keep: 'hours', dress: 'cozy' } });
  });
  it('keeps the real plan whole', () => {
    expect(toPlan(f, null)).toMatchObject({ title: 'Dinner', kind: 'date', day: '2026-06-13', start: '19:00', place: 'The old pier' });
    expect(toEvent(f, { repeat: null })).toMatchObject({ v: 1, repeat: null });
  });
});
