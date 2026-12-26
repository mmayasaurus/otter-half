import { describe, expect, it } from 'vitest';
import { canOpenThanks, openDayFor, planThanks, queryThanks, viewThanks } from './thanksRules';
import { CARE_CURRENTS } from './content/careCurrents';
import type { Thanks, UsRef } from './types';

const ctx = { me: 'a', partner: 'b' as string | null, tag: '17q8sej', today: '2026-12-25', jarDay: 0, at: 1000 };
const about: UsRef = { module: 'us-chores', kind: 'job', id: 'bins', title: 'Took the bins out' };

describe('openDayFor', () => {
  it('finds the first jar day on or after today, for every weekday', () => {
    // 2026-12-25 is a Friday (5)
    expect([0, 1, 2, 3, 4, 5, 6].map((d) => openDayFor('2026-12-25', d))).toEqual([
      '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2026-12-25', '2026-12-26',
    ]);
  });
  it('uses today when today is jar day', () => {
    expect(openDayFor('2026-12-27', 0)).toBe('2026-12-27');
  });
});

describe('canOpenThanks', () => {
  it('opens what is not held, what is due, and what was opened', () => {
    expect(canOpenThanks({}, '2026-12-25')).toBe(true);
    expect(canOpenThanks({ holdForJarDay: true, openDay: '2026-12-27' }, '2026-12-26')).toBe(false);
    expect(canOpenThanks({ holdForJarDay: true, openDay: '2026-12-27' }, '2026-12-27')).toBe(true);
    expect(canOpenThanks({ holdForJarDay: true, openDay: '2026-12-27' }, '2027-01-03')).toBe(true);
    expect(canOpenThanks({ holdForJarDay: true, openDay: '2026-12-27', openedAt: 5 }, '2026-12-26')).toBe(true);
    // a note written on jar day is in that day's pour
    expect(canOpenThanks({ holdForJarDay: true, openDay: openDayFor('2026-12-27', 0) }, '2026-12-27')).toBe(true);
  });
});

describe('planThanks', () => {
  it('shapes a note and trims its limits', () => {
    const plan = planThanks({ to: 'b', kind: 'note', text: `  ${'x'.repeat(600)}`, parts: { did: 'd'.repeat(300), says: '  ' }, current: 'carried' }, ctx);
    expect(plan.ok && plan.kind).toBe('note');
    if (!plan.ok) return;
    expect(plan.doc).toMatchObject({ from: 'a', to: 'b', at: 1000, kind: 'note', current: 'carried' });
    expect(plan.doc.text).toHaveLength(500);
    expect(plan.doc.parts).toEqual({ did: 'd'.repeat(280) });
    expect(plan.doc).not.toHaveProperty('openDay');
  });

  it('accepts a note made only of parts and refuses an empty one', () => {
    expect(planThanks({ to: 'b', kind: 'note', parts: { meant: 'I felt looked after' } }, ctx).ok).toBe(true);
    expect(planThanks({ to: 'b', kind: 'note', text: '  ' }, ctx).ok).toBe(false);
    expect(planThanks({ to: 'b', kind: 'note', parts: {} }, ctx).ok).toBe(false);
  });

  it('fixes openDay at write time when held', () => {
    const plan = planThanks({ to: 'b', kind: 'note', text: 'For the jar', holdForJarDay: true }, ctx);
    expect(plan.ok && plan.doc).toMatchObject({ holdForJarDay: true, openDay: '2026-12-27' });
    const onJarDay = planThanks({ to: 'b', kind: 'note', text: 'For the jar', holdForJarDay: true }, { ...ctx, today: '2026-12-27' });
    expect(onJarDay.ok && onJarDay.doc.openDay).toBe('2026-12-27');
  });

  it('gives a stamp a deterministic id and needs `about`', () => {
    const one = planThanks({ to: 'b', kind: 'stamp', about }, ctx);
    const two = planThanks({ to: 'b', kind: 'stamp', about: { ...about, title: 'Bins!' } }, { ...ctx, at: 2000 });
    expect(one.ok && one.kind === 'stamp' && one.id).toBe('s.us-chores.job.bins.17q8sej');
    expect(two.ok && two.kind === 'stamp' && two.id).toBe('s.us-chores.job.bins.17q8sej');
    expect(planThanks({ to: 'b', kind: 'stamp' }, ctx).ok).toBe(false);
  });

  it('only thanks the partner', () => {
    expect(planThanks({ to: 'a', kind: 'note', text: 'Me!' }, ctx).ok).toBe(false);
    expect(planThanks({ to: 'stranger', kind: 'note', text: 'Hi' }, ctx).ok).toBe(false);
    expect(planThanks({ to: 'b', kind: 'note', text: 'Hi' }, { ...ctx, partner: null }).ok).toBe(false);
    expect(planThanks({ to: 'b', kind: 'note', text: 'Hi', current: 'bribed' as never }, ctx)).toMatchObject({ ok: true });
  });
});

describe('the courtesy seal', () => {
  const held: Thanks = {
    id: 'n1', from: 'a', to: 'b', at: 10, kind: 'note', text: 'You carried the week', parts: { did: 'the shop' },
    current: 'carried', about, holdForJarDay: true, openDay: '2026-12-27',
  };

  it('withholds the body from the reader until open day', () => {
    const reader = viewThanks(held, 'b', '2026-12-26');
    expect(reader.sealed).toBe(true);
    expect(reader).not.toHaveProperty('text');
    expect(reader).not.toHaveProperty('parts');
    expect(reader).not.toHaveProperty('current');
    expect(reader).not.toHaveProperty('about');
    expect(reader).toMatchObject({ id: 'n1', from: 'a', to: 'b', openDay: '2026-12-27' });
    expect(viewThanks(held, 'b', '2026-12-27')).toEqual({ ...held, sealed: false });
  });

  it('always shows the giver their own note in full', () => {
    expect(viewThanks(held, 'a', '2026-12-26')).toEqual({ ...held, sealed: false });
  });

  it('filters, seals and sorts newest first', () => {
    const all: Thanks[] = [
      held, { id: 's1', from: 'b', to: 'a', at: 30, kind: 'stamp', about }, { id: 'n2', from: 'a', to: 'b', at: 20, kind: 'note', text: 'Open' },
    ];
    expect(queryThanks(all, {}, 'b', '2026-12-26').map((t) => [t.id, t.sealed])).toEqual([['s1', false], ['n2', false], ['n1', true]]);
    expect(queryThanks(all, { to: 'b' }, 'a', '2026-12-26').map((t) => t.id)).toEqual(['n2', 'n1']);
    expect(queryThanks(all, { from: 'b' }, 'a', '2026-12-26').map((t) => t.id)).toEqual(['s1']);
    expect(queryThanks(all, { kind: 'stamp' }, 'a', '2026-12-26').map((t) => t.id)).toEqual(['s1']);
    expect(queryThanks(all, { since: 20 }, 'a', '2026-12-26').map((t) => t.id)).toEqual(['s1', 'n2']);
    expect(queryThanks(all, { about: { ...about, title: 'x' } }, 'a', '2026-12-26').map((t) => t.id)).toEqual(['s1', 'n1']);
    // Its reader is not told by the filter what a sealed note is about, until the day.
    expect(queryThanks(all, { about }, 'b', '2026-12-26').map((t) => t.id)).toEqual(['s1']);
    expect(queryThanks(all, { about }, 'b', '2026-12-27').map((t) => t.id)).toEqual(['s1', 'n1']);
  });
});

describe('care currents', () => {
  it('has the ten currents with complete copy', () => {
    expect(Object.keys(CARE_CURRENTS)).toEqual([
      'noticed', 'told', 'held', 'carried', 'chosen', 'surprised', 'cheered', 'played-with', 'steadied', 'given-room',
    ]);
    for (const c of Object.values(CARE_CURRENTS)) expect(c.label && c.feeling && c.emoji).toBeTruthy();
  });
});
