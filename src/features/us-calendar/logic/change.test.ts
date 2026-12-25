import { describe, expect, it } from 'vitest';
import type { CalEvent, EventFields } from '../model';
import { describeChange, diffFields, exceptionPatch, LINE_MAX } from './change';
import { ME, YOU, occ } from './testkit';

const c = { me: { id: ME, name: 'Ana' }, today: '2026-06-01', now: Date.parse('2026-06-01T10:00Z'), tz: 'UTC', h12: true };
const make = (d: Partial<CalEvent> = {}) => occ('a', { title: "Dinner at Luca's", day: '2026-06-13', start: '19:00', tz: 'UTC', ...d });
const wrapped = (d: Partial<CalEvent> = {}) => make({ title: '', surprise: { by: ME, keep: 'hours' }, ...d });

describe('describeChange', () => {
  it('announces a new plan that includes the partner', () => {
    expect(describeChange(null, make({ title: 'Dinner' }), c)).toBe('Ana added Dinner · Sat 13 June, 7 pm');
    expect(describeChange(null, make({ who: YOU, title: 'Dentist' }), c)).toBe('Ana added Dentist · Sat 13 June, 7 pm');
  });
  it('says nothing about my own plans', () => {
    expect(describeChange(null, make({ who: ME }), c)).toBeNull();
    expect(describeChange(make({ who: ME }), null, c)).toBeNull();
    expect(describeChange(make({ who: ME }), make({ who: ME, start: '18:00' }), c)).toBeNull();
  });
  it('announces and withdraws a surprise without its title', () => {
    expect(describeChange(null, wrapped(), c)).toBe('Ana planned something for Sat 13 June');
    expect(describeChange(wrapped(), null, c)).toBe('Plans changed for Sat 13 June. That time is yours again.');
    expect(describeChange(wrapped(), wrapped({ start: '18:00' }), c)).toBe('The surprise moved to 6 pm');
    expect(describeChange(wrapped(), make(), c)).toBeNull();
  });
  it('announces a removal', () => {
    expect(describeChange(make({ title: 'Picnic' }), null, c)).toBe('Picnic on Sat 13 June came off the calendar');
  });
  it('announces a new day before a new time, a time before a place, a place before an owner', () => {
    expect(describeChange(make(), make({ day: '2026-06-14', start: '18:00' }), c)).toBe("Dinner at Luca's moved to Sun 14 June, 6 pm");
    expect(describeChange(make(), make({ start: '18:00', place: 'Quay' }), c)).toBe("Dinner at Luca's moved to 6 pm");
    expect(describeChange(make(), make({ start: undefined, allDay: true }), c)).toBe("Dinner at Luca's is now all day");
    expect(describeChange(make({ who: ME }), make({ place: 'Quay Street' }), c)).toBe("Dinner at Luca's is now at Quay Street");
    expect(describeChange(make({ who: ME, title: 'Lunch' }), make({ title: 'Lunch' }), c)).toBe('Ana put you on Lunch · Sat 13 June, 7 pm');
  });
  it('keeps quiet about small edits and about no change at all', () => {
    expect(describeChange(make(), make({ title: 'Dinner', notes: 'x', emoji: '🍝', remind: [10] }), c)).toBeNull();
    expect(describeChange(make({ place: 'Quay' }), make(), c)).toBeNull();
    expect(describeChange(make(), make(), c)).toBeNull();
    expect(describeChange(null, null, c)).toBeNull();
  });
  it('keeps quiet once the plan is over', () => {
    const late = { ...c, now: Date.parse('2026-06-14T10:00Z') };
    expect(describeChange(make(), make({ start: '18:00' }), late)).toBeNull();
    expect(describeChange(make(), null, late)).toBeNull();
  });
  it('shortens the title to stay within 60 characters', () => {
    const title = 'An exceptionally long evening of board games, cheese and even more cheese';
    for (const line of [describeChange(null, make({ title }), c), describeChange(make({ title }), null, c), describeChange(make({ title }), make({ title, day: '2026-06-20' }), c)]) {
      expect(Array.from(line!).length).toBeLessThanOrEqual(LINE_MAX);
      expect(line).toContain('…');
    }
  });
});

describe('patches', () => {
  const base: EventFields = { title: 'Film', kind: 'plain', who: 'both', allDay: false, day: '2026-06-12', start: '20:00', tz: 'UTC', place: 'Sofa', remind: [60] };
  it('holds only changed fields, and null for a cleared one', () => {
    expect(diffFields(base, { ...base, place: '', start: '21:00' })).toEqual({ place: null, start: '21:00' });
    expect(diffFields(base, { ...base, notes: '', endDay: null })).toEqual({});
  });
  it('marks a field emptied for one day, and inherits again when it matches the series', () => {
    expect(exceptionPatch(base, base, { ...base, place: '', remind: [] })).toEqual({ place: '', remind: [] });
    const changed = { ...base, start: '18:00' };
    expect(exceptionPatch(base, changed, base)).toEqual({ start: null });
  });
});
