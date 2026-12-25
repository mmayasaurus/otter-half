import { describe, expect, it } from 'vitest';
import type { KeyDate, Milestone } from '@/kits/us-common-kit';
import { CELEBRATION_LINES, celebrationLine } from './content/celebrations';
import { aheadList, behindList, dueCard, dueList, milestoneNote, planMoment, progress, seenId, whenLine } from './milestoneView';

const SINCE = '2021-03-12';
const TODAY = '2026-12-25';
const find = (id: string): Milestone => {
  const m = aheadList(SINCE, TODAY).find((x) => x.id === id);
  if (!m) throw new Error(`no ${id} ahead`);
  return m;
};
const m = (id: string, day: string, kind: Milestone['kind']): Milestone => ({ id, day, kind, label: id });
const birthday: KeyDate = { id: 'k1', kind: 'birthday', title: "Sam's birthday", day: '1990-04-12', yearly: true, who: 'b', createdBy: 'a' };

describe('ahead and behind', () => {
  it('splits at today', () => {
    expect(aheadList(SINCE, TODAY).every((x) => x.day > TODAY)).toBe(true);
    const behind = behindList(SINCE, '2023-12-07'); // 1,000 days
    expect(behind[0]).toMatchObject({ id: 'days-1000', day: '2023-12-07' });
    expect(behind.at(-1)!.day >= SINCE).toBe(true);
  });
});

describe('progress', () => {
  it('starts from the first day when nothing is behind', () => {
    const p = progress('2026-12-20', TODAY)!;
    expect(p.today).toBeNull();
    expect(p.next).not.toBeNull();
    expect(p.value).toBeCloseTo(5 / ((Date.parse(p.next!.day) - Date.parse('2026-12-20')) / 86_400_000));
  });
  it('is full on a milestone day', () => {
    const p = progress('2024-03-30', TODAY)!;
    expect(p).toMatchObject({ value: 1, today: { id: 'days-1000' } });
  });
  it('is nothing once the last one has passed', () => {
    expect(progress('1900-01-01', TODAY)).toBeNull();
  });
});

describe('notes', () => {
  const ctx = { since: SINCE, today: TODAY, dates: [] as KeyDate[] };
  it('matches the vector', () => {
    expect(find('days-2500').day).toBe('2028-01-15');
    expect(milestoneNote(find('days-2500'), ctx)).toBe('lands on a Saturday');
    expect(milestoneNote({ day: '2027-04-12' }, ctx)).toBe('a Monday');
    expect(find('years-6').day).toBe('2027-03-12');
    expect(milestoneNote(find('years-6'), ctx)).toBe('a Friday. Handy.');
  });
  it('puts a shared key date first, and ignores the together-since row and removed dates', () => {
    expect(milestoneNote({ day: '2027-04-12' }, { ...ctx, dates: [birthday] })).toBe("the same day as Sam's birthday");
    const fixed: KeyDate = { ...birthday, id: 'together-since', fixed: 'together-since', day: SINCE, title: 'Together since' };
    expect(milestoneNote(find('years-6'), { ...ctx, dates: [fixed, { ...birthday, deletedAt: 1 }] })).toBe('a Friday. Handy.');
  });
  it('notices the weekday of day one', () => {
    expect(milestoneNote({ day: '2027-04-12' }, { ...ctx, since: '2026-12-21' })).toBe('a Monday, same as day one');
  });
});

describe('the card', () => {
  const due = [m('fun-x', '2026-12-20', 'fun'), m('years-2', '2026-12-23', 'years'), m('days-700', '2026-12-23', 'days')];
  it('takes the newest day, then years before days, and skips what I have seen', () => {
    expect(dueCard(due, () => false)?.id).toBe('years-2');
    expect(dueCard(due, (x) => x.id === 'years-2')?.id).toBe('days-700');
    expect(dueCard(due, (x) => x.kind !== 'fun')?.id).toBe('fun-x');
    expect(dueCard(due, () => true)).toBeNull();
  });
  it('covers seven days', () => {
    expect(dueList('2024-03-30', '2026-12-31').map((x) => x.id)).toContain('days-1000');
    expect(dueList('2024-03-30', '2027-01-01').map((x) => x.id)).not.toContain('days-1000');
  });
  it('says when', () => {
    expect(whenLine(TODAY, TODAY)).toBe('Today');
    expect(whenLine('2026-12-24', TODAY)).toBe('Yesterday');
    expect(whenLine('2026-12-20', TODAY)).toBe('On Sunday');
  });
  it('has a stable, safe id', () => {
    expect(seenId('2024-03-30', 'days-1000', 'm_8fk2')).toBe('2024-03-30.days-1000.m_8fk2');
    expect(seenId('2024-03-30', 'days-1000', 'a/b c.d')).toBe('2024-03-30.days-1000.a_b_c_d');
    expect(seenId('2024-03-30', 'x', 'y'.repeat(90))).toHaveLength('2024-03-30.x.'.length + 40);
  });
});

describe('planMoment', () => {
  const years = m('years-2', '2026-12-23', 'years');
  const days = m('days-700', '2026-12-23', 'days');
  const fun = m('fun-x', '2026-12-20', 'fun');
  const due = [fun, years, days];
  const note = { from: '2020-01-01', to: '2021-01-01', by: 'a', at: 0, n: 2 };
  it('maps kinds and fires one moment per day', () => {
    expect(planMoment(years, due, null, 0)).toEqual({ moment: 'milestone.reached' });
    expect(planMoment(days, due, null, 0)).toEqual({ moment: null });
    expect(planMoment(days, [days], null, 0)).toEqual({ moment: 'milestone.reached' });
    expect(planMoment(fun, due, null, 0)).toEqual({ moment: 'milestone.small' });
    expect(planMoment(m('months-3', '2026-12-21', 'months'), [], null, 0)).toEqual({ moment: 'milestone.small' });
  });
  it('leaves a date moved this week to the daily check', () => {
    expect(planMoment(years, due, note, 1000)).toBeNull();
    expect(planMoment(years, due, { ...note, n: 1 }, 1000)).not.toBeNull();
    expect(planMoment(years, due, note, 7 * 86_400_000)).not.toBeNull();
  });
});

describe('celebration lines', () => {
  it('are sixteen different lines, picked the same way every time', () => {
    const all = Object.values(CELEBRATION_LINES).flat();
    expect(new Set(all).size).toBe(16);
    const line = celebrationLine({ id: 'days-1000', kind: 'days' });
    expect(CELEBRATION_LINES.days).toContain(line);
    expect(celebrationLine({ id: 'days-1000', kind: 'days' })).toBe(line);
  });
});
