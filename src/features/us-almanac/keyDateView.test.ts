import { describe, expect, it } from 'vitest';
import type { KeyDate } from '@/kits/us-common-kit';
import {
  activeCount, canSave, countdownLabel, dateSubline, dayProblem, draftOf, groupDates, inputOf, kindOrder, newDraft, nextVisit, stripDates, touch, twinOf, withKind,
} from './keyDateView';

const TODAY = '2026-12-25';
const people = { me: 'a', partner: 'b', partnerName: 'Sam' };
const date = (id: string, day: string, patch: Partial<KeyDate> = {}): KeyDate => ({ id, kind: 'countdown', title: id, day, yearly: false, who: 'both', createdBy: 'a', ...patch });

describe('choosing a kind', () => {
  it('applies the defaults of each', () => {
    expect(newDraft('anniversary', people)).toMatchObject({ yearly: true, who: 'both', emoji: '💞' });
    expect(newDraft('birthday', people)).toMatchObject({ yearly: true, who: 'b', emoji: '🎂' });
    expect(newDraft('birthday', { me: 'a', partner: null, partnerName: null })).toMatchObject({ who: 'a' });
    expect(newDraft('countdown', people)).toMatchObject({ yearly: false, who: 'both', emoji: '⏳' });
    expect(newDraft('visit', people)).toMatchObject({ yearly: false, emoji: '🧳' });
    expect(newDraft('custom', people)).toMatchObject({ yearly: false, emoji: '⭐' });
  });
  it('leaves what I set by hand alone', () => {
    const d = withKind(touch(newDraft('countdown', people), { emoji: '🎸' }), 'birthday', people);
    expect(d).toMatchObject({ kind: 'birthday', yearly: true, who: 'b', emoji: '🎸' });
    const saved = withKind(draftOf(date('x', TODAY, { emoji: '🚂' }), people), 'birthday', people);
    expect(saved).toMatchObject({ kind: 'birthday', yearly: false, who: 'both', emoji: '🚂' });
  });
  it('puts visits first while apart', () => {
    expect(kindOrder(true)[0]).toBe('visit');
    expect(kindOrder(true)).toHaveLength(5);
    expect(kindOrder(false)[0]).toBe('anniversary');
  });
});

describe('the draft', () => {
  const base = { ...newDraft('countdown', people), title: ' Lisbon ', day: TODAY };
  it('needs a title and a day; new countdowns look forward', () => {
    expect(canSave(base, TODAY)).toBe(true);
    expect(canSave({ ...base, title: '  ' }, TODAY)).toBe(false);
    expect(dayProblem({ ...base, day: '' }, TODAY)).toBe('empty');
    expect(dayProblem({ ...base, day: '2026-02-30' }, TODAY)).toBe('unreal');
    expect(dayProblem({ ...base, day: '2026-12-24' }, TODAY)).toBe('past');
    expect(dayProblem({ ...base, id: 'k', day: '2026-12-24' }, TODAY)).toBeNull();
    expect(dayProblem({ ...base, kind: 'custom', day: '2026-12-24' }, TODAY)).toBeNull();
  });
  it('trims the title, and keeps noYear for yearly birthdays and anniversaries', () => {
    expect(inputOf({ ...base, noYear: true })).toMatchObject({ title: 'Lisbon', noYear: false });
    expect(inputOf({ ...newDraft('birthday', people), title: 'S', day: '1990-04-12', noYear: true })).toMatchObject({ noYear: true });
  });
  it('spots a twin by kind, month and day', () => {
    const dates = [date('one', '1990-04-12', { kind: 'birthday' }), date('gone', '2020-05-01', { kind: 'birthday', deletedAt: 1 })];
    expect(twinOf({ kind: 'birthday', day: '1991-04-12' }, dates)?.id).toBe('one');
    expect(twinOf({ id: 'one', kind: 'birthday', day: '1991-04-12' }, dates)).toBeNull();
    expect(twinOf({ kind: 'visit', day: '1991-04-12' }, dates)).toBeNull();
    expect(twinOf({ kind: 'birthday', day: '2020-05-01' }, dates)).toBeNull();
    expect(twinOf({ kind: 'birthday', day: '' }, dates)).toBeNull();
  });
});

describe('rows', () => {
  it('counts down and up', () => {
    expect([-2, -1, 0, 1, 2, 1200].map(countdownLabel)).toEqual(['2 days ago', 'Yesterday', 'Today', 'Tomorrow', '2 days', '1,200 days']);
  });
  it('says how many years, or the date', () => {
    const occ = { day: '2027-04-12', inDays: 108, turning: 37 };
    expect(dateSubline({ kind: 'birthday', yearly: true }, occ, TODAY)).toBe('turning 37');
    expect(dateSubline({ kind: 'anniversary', yearly: true }, occ, TODAY)).toBe('37 years');
    expect(dateSubline({ kind: 'anniversary', yearly: true }, { ...occ, turning: 1 }, TODAY)).toBe('1 year');
    expect(dateSubline({ kind: 'birthday', yearly: true, noYear: true }, occ, TODAY)).toBe('Mon, Apr 12, 2027');
    expect(dateSubline({ kind: 'countdown', yearly: false }, { day: '2026-12-30', inDays: 5 }, TODAY)).toBe('Wed, Dec 30');
  });
  it('groups at 30 and 31 days, and keeps removed ones for 30', () => {
    const now = 100 * 86_400_000;
    const g = groupDates(
      [date('d30', '2027-01-24'), date('d31', '2027-01-25'), date('past', '2026-12-20'), date('r1', TODAY, { deletedAt: now - 1 }), date('r40', TODAY, { deletedAt: now - 40 * 86_400_000 })],
      TODAY, now,
    );
    const ids = (rows: { date: KeyDate }[]): string[] => rows.map((r) => r.date.id);
    expect([ids(g.soon), ids(g.later), ids(g.behind), ids(g.removed)]).toEqual([['d30'], ['d31'], ['past'], ['r1']]);
  });
  it('shows four on the page, none of them past', () => {
    const dates = [1, 2, 3, 4, 5].map((n) => date(`d${n}`, `2026-12-2${n + 4}`));
    expect(stripDates([date('past', '2026-12-01'), ...dates], TODAY).map((r) => r.date.id)).toEqual(['d1', 'd2', 'd3', 'd4']);
  });
  it('finds the next visit and counts stored dates', () => {
    const dates = [date('c', '2026-12-26'), date('v0', '2026-12-01', { kind: 'visit' }), date('v', '2027-01-03', { kind: 'visit' })];
    expect(nextVisit(dates, TODAY)?.date.id).toBe('v');
    expect(activeCount([...dates, date('t', TODAY, { fixed: 'together-since' }), date('x', TODAY, { deletedAt: 1 })])).toBe(3);
  });
});
