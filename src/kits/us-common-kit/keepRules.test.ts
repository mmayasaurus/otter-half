import { describe, expect, it } from 'vitest';
import { keepRefusal, longRemovedIds, onThisDay, planKeep, queryKeepsakes, type KeepsakeDoc } from './keepRules';
import type { KeepInput, Keepsake, UsRef } from './types';

const source: UsRef = { module: 'us-dates', kind: 'plan', id: 'p1', title: 'Harbour picnic', emoji: '🧺' };
const base: KeepInput = { kind: 'date', day: '2026-12-25', title: 'Harbour picnic', by: 'both', source };
const AT = 1_800_000_000_000;

describe('planKeep', () => {
  it('derives the id from the source and writes the whole document the first time', () => {
    const plan = planKeep(undefined, { ...base, body: 'Cold chips, warm hands', photos: ['b1', 'b2'], sides: { a: 'You fed a gull' } }, { at: AT });
    expect(plan).toEqual({
      ok: true, id: 'k.us-dates.plan.p1',
      write: {
        day: '2026-12-25', kind: 'date', title: 'Harbour picnic', by: 'both', source, at: AT,
        body: 'Cold chips, warm hands', photos: ['b1', 'b2'], sides: { a: 'You fed a gull' }, deletedAt: null,
      },
    });
  });

  it('gives twin keeps of one source the same id whatever the title says', () => {
    const one = planKeep(undefined, base, { at: AT });
    const two = planKeep(undefined, { ...base, title: 'Picnic!', source: { ...source, title: 'Renamed', emoji: '🌊' } }, { at: AT + 5 });
    expect(one.ok && two.ok && one.id === two.id).toBe(true);
    const odd = planKeep(undefined, { ...base, source: { module: 'us-lists', kind: 'item', id: 'groceries/oat milk', title: 'Oat milk' } }, { at: AT });
    expect(odd.ok && odd.id).toBe('k.us-lists.item.h1potg2r1wxm2h5');
  });

  it('merges the provided fields, never `at`, when kept again', () => {
    const existing: KeepsakeDoc = { ...base, at: AT, sides: { a: 'mine' } };
    const plan = planKeep(existing, { ...base, title: 'Harbour picnic, take two', sides: { b: 'theirs' } }, { at: AT + 99 });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.write).toBeUndefined();
    expect(plan.patch).toMatchObject({ title: 'Harbour picnic, take two', sides: { b: 'theirs' }, deletedAt: null });
    expect(plan.patch).not.toHaveProperty('at');
    // only the caller's side is in the patch, so a JSON merge keeps the partner's line
    expect((plan.patch as { sides: object }).sides).toEqual({ b: 'theirs' });
  });

  it('brings a removed keepsake back on a manual keep but not on an auto keep', () => {
    const removed: KeepsakeDoc = { ...base, at: AT, deletedAt: AT + 10 };
    const manual = planKeep(removed, base, { at: AT + 20 });
    expect(manual.ok && manual.patch?.deletedAt).toBeNull();
    const auto = planKeep(removed, base, { at: AT + 20, auto: true });
    expect(auto).toEqual({ ok: true, id: 'k.us-dates.plan.p1' });
    const autoLive = planKeep({ ...base, at: AT }, { ...base, title: 'Changed' }, { at: AT + 20, auto: true });
    expect(autoLive).toEqual({ ok: true, id: 'k.us-dates.plan.p1' });
    const autoFirst = planKeep(undefined, base, { at: AT, auto: true });
    expect(autoFirst.ok && autoFirst.write?.at).toBe(AT);
    // My phone may not know that the partner removed it: by hand it comes back, by itself it does not.
    expect(autoFirst.ok && autoFirst.write).not.toHaveProperty('deletedAt');
    const blind = planKeep(undefined, base, { at: AT });
    expect(blind.ok && blind.write?.deletedAt).toBeNull();
  });

  it('refuses heavy things and writes nothing', () => {
    const answer = (depth?: 1 | 2 | 3 | 4): KeepInput => ({ ...base, kind: 'answer', depth });
    expect(planKeep(undefined, answer(3), { at: AT })).toEqual({ ok: false, reason: 'heavy' });
    expect(planKeep(undefined, answer(4), { at: AT })).toEqual({ ok: false, reason: 'heavy' });
    expect(planKeep(undefined, answer(undefined), { at: AT })).toEqual({ ok: false, reason: 'heavy' });
    expect(planKeep(undefined, answer(1), { at: AT }).ok).toBe(true);
    expect(planKeep(undefined, answer(2), { at: AT }).ok).toBe(true);
    expect(planKeep(undefined, { ...base, heavy: true }, { at: AT })).toEqual({ ok: false, reason: 'heavy' });
    expect(planKeep(undefined, { ...base, source: { ...source, module: 'us-raft-check' } }, { at: AT })).toEqual({ ok: false, reason: 'heavy' });
    expect(planKeep(undefined, { ...base, source: { ...source, kind: 'talk-later' } }, { at: AT })).toEqual({ ok: false, reason: 'heavy' });
    // heavy wins even for an auto keep and even when a document already exists
    expect(planKeep({ ...base, at: AT }, { ...base, heavy: true }, { at: AT, auto: true })).toEqual({ ok: false, reason: 'heavy' });
    // depth is only a rule for answers
    expect(planKeep(undefined, { ...base, depth: 4 }, { at: AT }).ok).toBe(true);
  });

  it('refuses invalid input', () => {
    expect(keepRefusal({ ...base, title: '   ' })).toBe('invalid');
    expect(keepRefusal({ ...base, day: '2026-02-30' })).toBe('invalid');
    expect(keepRefusal({ ...base, day: 'yesterday' })).toBe('invalid');
    expect(keepRefusal({ ...base, source: { ...source, id: '' } })).toBe('invalid');
    expect(keepRefusal(base)).toBeNull();
  });

  it('applies the limits and never stores depth or heavy', () => {
    const plan = planKeep(undefined, {
      ...base, title: `  ${'t'.repeat(200)}  `, body: 'b'.repeat(900), photos: ['1', '2', '3', '4', '5', '6', '7', '8'],
      sides: { a: 's'.repeat(300), b: '   ' }, depth: 1, heavy: false, hidden: true,
    }, { at: AT });
    expect(plan.ok).toBe(true);
    if (!plan.ok || !plan.write) return;
    expect(plan.write.title).toHaveLength(80);
    expect(plan.write.body).toHaveLength(500);
    expect(plan.write.photos).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(plan.write.sides).toEqual({ a: 's'.repeat(140) });
    expect(plan.write.hidden).toBe(true);
    expect(plan.write).not.toHaveProperty('depth');
    expect(plan.write).not.toHaveProperty('heavy');
    expect(plan.write.deletedAt).toBeNull();
  });
});

const k = (id: string, day: string, extra: Partial<Keepsake> = {}): Keepsake => ({
  id, day, at: Number(day.replace(/-/g, '')), kind: 'memory', title: id, by: 'both', source: { ...source, id }, ...extra,
});

describe('queryKeepsakes', () => {
  const all = [
    k('a', '2026-01-01'), k('b', '2026-03-01', { kind: 'laugh' }), k('c', '2026-03-01', { at: 99999999999 }),
    k('gone', '2026-02-01', { deletedAt: 5 }), k('tucked', '2026-02-02', { hidden: true }),
  ];

  it('excludes removed and hidden, newest day first then newest at', () => {
    expect(queryKeepsakes(all).map((x) => x.id)).toEqual(['c', 'b', 'a']);
    expect(queryKeepsakes(all, { includeHidden: true }).map((x) => x.id)).toEqual(['c', 'b', 'tucked', 'a']);
  });

  it('filters by kinds and an inclusive day range, then limits', () => {
    expect(queryKeepsakes(all, { kinds: ['laugh'] }).map((x) => x.id)).toEqual(['b']);
    expect(queryKeepsakes(all, { from: '2026-03-01' }).map((x) => x.id)).toEqual(['c', 'b']);
    expect(queryKeepsakes(all, { to: '2026-01-01' }).map((x) => x.id)).toEqual(['a']);
    expect(queryKeepsakes(all, { from: '2026-01-02', to: '2026-02-28' })).toEqual([]);
    expect(queryKeepsakes(all, { limit: 2 }).map((x) => x.id)).toEqual(['c', 'b']);
    expect(queryKeepsakes(all, { limit: 0 })).toEqual([]);
  });
});

describe('onThisDay', () => {
  it('echoes earlier years on the same month and day, most recent first', () => {
    const all = [k('y24', '2024-12-25'), k('y22', '2022-12-25'), k('now', '2026-12-25'), k('other', '2025-12-24'), k('future', '2027-12-25')];
    expect(onThisDay(all, '2026-12-25').map((x) => x.id)).toEqual(['y24', 'y22']);
  });

  it('brings a 29 February keepsake back on 28 February outside leap years', () => {
    const all = [k('leap', '2024-02-29'), k('plain', '2025-02-28')];
    expect(onThisDay(all, '2027-02-28').map((x) => x.id)).toEqual(['plain', 'leap']);
    expect(onThisDay(all, '2028-02-28').map((x) => x.id)).toEqual(['plain']);
    expect(onThisDay(all, '2028-02-29').map((x) => x.id)).toEqual(['leap']);
    expect(onThisDay(all, '2027-03-01')).toEqual([]);
  });

  it('leaves out hidden and removed rows', () => {
    const all = [k('ok', '2020-12-25'), k('hid', '2021-12-25', { hidden: true }), k('del', '2022-12-25', { deletedAt: 1 })];
    expect(onThisDay(all, '2026-12-25').map((x) => x.id)).toEqual(['ok']);
    expect(onThisDay(all, 'nonsense')).toEqual([]);
  });
});

describe('housekeeping helper', () => {
  it('lists rows removed more than 30 days ago', () => {
    const DAY = 86_400_000;
    const rows = [
      { id: 'old', data: { deletedAt: AT - 31 * DAY } }, { id: 'recent', data: { deletedAt: AT - 29 * DAY } },
      { id: 'live', data: {} }, { id: 'locked', data: null },
    ];
    expect(longRemovedIds(rows, AT)).toEqual(['old']);
  });
});
