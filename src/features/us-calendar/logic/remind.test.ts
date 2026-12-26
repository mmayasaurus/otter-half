import { describe, expect, it } from 'vitest';
import type { KeyDate } from '@/kits/us-common-kit';
import { newestId } from './testids';
import { dueHeadsUps, dueReminders, headsUpId, headsUpLine, ledgerId, noteGiftId, pickNearest, recipients, reminderLine } from './remind';
import { slotId } from '../model';
import { ME, YOU, occ } from './testkit';

const at = (iso: string): number => Date.parse(iso);
const ctx = (now: string, zones: Record<string, string> = {}) => ({ now: at(now), members: [ME, YOU], zoneOf: (m: string) => zones[m] ?? 'UTC' });
const dinner = occ('a', { title: 'Dinner', day: '2026-06-13', start: '19:00', end: '21:00', tz: 'UTC', remind: [60, 1440] });

describe('dueReminders', () => {
  const offsets = (now: string) => dueReminders([dinner], ctx(now)).filter((d) => d.member === ME).map((d) => d.offset);
  it('is due from its time until the plan ends', () => {
    expect(offsets('2026-06-12T18:59Z')).toEqual([]);
    expect(offsets('2026-06-12T19:00Z')).toEqual([1440]);
    expect(offsets('2026-06-13T18:00Z')).toEqual([60, 1440]);
    expect(offsets('2026-06-13T20:59Z')).toEqual([60, 1440]);
    expect(offsets('2026-06-13T21:00Z')).toEqual([]);
  });
  it('only the nearest speaks, per person', () => {
    const { fire, quiet } = pickNearest(dueReminders([dinner], ctx('2026-06-13T18:30Z')), (d) => d.subject.key);
    expect(fire.map((d) => [d.member, d.offset])).toEqual([[ME, 60], [YOU, 60]]);
    expect(quiet.map((d) => d.offset)).toEqual([1440, 1440]);
  });
  it('rings all-day plans at nine where each person is', () => {
    const picnic = occ('p', { day: '2026-06-13', remind: [0, 1440] });
    const c = ctx('2026-06-12T23:30Z', { [ME]: 'Asia/Tokyo', [YOU]: 'America/New_York' });
    // 08:30 on the 13th in Tokyo: only the day-before one; 19:30 on the 12th in New York: the same.
    expect(dueReminders([picnic], c).map((d) => [d.member, d.offset])).toEqual([[ME, 1440], [YOU, 1440]]);
    const later = dueReminders([picnic], { ...c, now: at('2026-06-13T00:00Z') });
    expect(later.filter((d) => d.member === ME).map((d) => d.offset)).toEqual([0, 1440]);
    expect(later.filter((d) => d.member === YOU).map((d) => d.offset)).toEqual([1440]);
  });
  it('reminds again once the plan has moved, and only then', () => {
    const ids = (o: typeof dinner) => dueReminders([o], ctx('2026-06-13T18:30Z')).filter((d) => d.member === ME && d.offset === 60).map((d) => d.id);
    const at7 = ids(dinner);
    expect(ids({ ...dinner, title: 'Supper', place: 'Luca' })).toEqual(at7);
    expect(ids({ ...dinner, start: '19:15' })).toHaveLength(1);
    expect(ids({ ...dinner, start: '19:15' })).not.toEqual(at7);
    const all = (day: string) => dueReminders([occ('p', { day, remind: [1440] })], ctx('2026-06-13T10:00Z', { [ME]: 'Asia/Tokyo' }))[0].id;
    expect(all('2026-06-13')).not.toBe(all('2026-06-14'));
  });
  it('goes to the chosen person only', () => {
    expect(recipients(YOU, [ME, YOU])).toEqual([YOU]);
    expect(recipients('both', [ME])).toEqual([ME]);
    expect(dueReminders([occ('a', { day: '2026-06-13', remind: [0], who: ME, remindWho: YOU })], ctx('2026-06-13T10:00Z')).map((d) => d.member)).toEqual([YOU]);
  });
});

describe('dueHeadsUps', () => {
  const bday: KeyDate = { id: 'd', kind: 'birthday', title: "Ben's birthday", day: '1990-06-20', yearly: true, who: YOU, createdBy: ME };
  it('tells only the other one about a birthday', () => {
    const due = dueHeadsUps([bday], [7, 1], '2026-06-13', ctx('2026-06-13T09:00Z'));
    expect(due.map((d) => [d.member, d.offset, d.id])).toEqual([[ME, 7, 'k.d.2026-06-20.7.0']]);
  });
  it('tells both about anything else, from nine o’clock', () => {
    const trip: KeyDate = { ...bday, kind: 'countdown', yearly: false, day: '2026-06-20', who: YOU };
    expect(dueHeadsUps([trip], [7], '2026-06-13', ctx('2026-06-13T08:59Z'))).toEqual([]);
    expect(dueHeadsUps([trip], [7], '2026-06-13', ctx('2026-06-13T09:00Z'))).toHaveLength(2);
    expect(dueHeadsUps([{ ...trip, deletedAt: 1 }], [7], '2026-06-13', ctx('2026-06-13T10:00Z'))).toEqual([]);
  });
});

describe('lines and ids', () => {
  it('states the time', () => {
    expect(reminderLine(dinner, '2026-06-13', true)).toBe('Today 7 pm: Dinner');
    expect(reminderLine(occ('p', { title: 'Picnic', day: '2026-06-14' }), '2026-06-13', true)).toBe('Tomorrow: Picnic');
    expect(reminderLine(occ('p', { title: 'Trip to the coast', day: '2026-06-20' }), '2026-06-13', true)).toBe('Sat 20 June: Trip to the coast');
    expect(headsUpLine({ title: 'Our day' }, '2026-06-20', '2026-06-13')).toBe('In 7 days: Our day');
    expect(headsUpLine({ title: 'Our day' }, '2026-06-14', '2026-06-13')).toBe('Tomorrow: Our day');
  });
  it('keeps a surprise wrapped', () => {
    const s = occ('s', { title: '', day: '2026-06-13', start: '19:00', surprise: { by: ME, keep: 'hours' } });
    expect(reminderLine(s, '2026-06-13', true)).toBe("Today 7 pm: Something's planned");
  });
  it('makes stable ids under 80 characters', () => {
    const id = newestId();
    const start = at('2026-06-13T19:00Z');
    expect(ledgerId({ eventId: id, occDay: null, allDay: false, day: '2026-06-13' }, start, 60, 1)).toBe(`r.${id}.0.${(start / 60_000).toString(36)}.60.1`);
    expect(ledgerId({ eventId: id, occDay: null, allDay: true, day: '2026-06-13' }, start, 0, 1)).toBe(`r.${id}.0.2026-06-13.0.1`);
    const longest = [ledgerId({ eventId: id, occDay: '2026-06-13', allDay: true, day: '2026-06-14' }, start, 10080, 1), headsUpId(id, '2026-06-13', 30, 1), noteGiftId(slotId(id, '2026-06-13', 1))];
    for (const x of longest) expect(x.length).toBeLessThanOrEqual(80);
  });
});
