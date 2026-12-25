import { describe, expect, it } from 'vitest';
import { fixture } from './fixtures';
import { dealFields, newDay } from './model';
import type { Mark, TideDay } from './model';
import { pairUpdate, settleUpdate, swapUpdate } from './updates';

const A = 'mem-a';
const B = 'mem-b';
const DAY = '2026-12-20';
const T0 = Date.UTC(2026, 11, 20, 9);
const H = 3_600_000;
const base = (promptId = 'fx-004', patch: Partial<TideDay> = {}): TideDay => ({ ...newDay(DAY, fixture(promptId)), ...patch });
const mark = (p: string, at: number, on = DAY): Mark => ({ p, at, on });
const lookup = (id: string) => dealFields(fixture(id));

describe('swapUpdate', () => {
  const next = dealFields(fixture('fx-001'));
  it('swaps and remembers the old prompt, never who', () => {
    const out = swapUpdate(base(), DAY, 'fx-004', next)!;
    expect(out.promptId).toBe('fx-001');
    expect(out.promptText).toBe(fixture('fx-001').text);
    expect(out.passed).toEqual(['fx-004']);
    expect(JSON.stringify(out)).not.toContain('mem-');
  });
  it('simultaneous swaps collapse into one: the second sees a different current prompt and aborts', () => {
    const afterFirst = swapUpdate(base(), DAY, 'fx-004', next)!;
    expect(swapUpdate(afterFirst, DAY, 'fx-004', dealFields(fixture('fx-002')))).toBeUndefined();
    expect(afterFirst.passed).toHaveLength(1);
  });
  it('refuses the fourth swap', () => {
    let d = base();
    for (const id of ['fx-001', 'fx-002', 'fx-003']) d = swapUpdate(d, DAY, d.promptId, dealFields(fixture(id)))!;
    expect(d.passed).toEqual(['fx-004', 'fx-001', 'fx-002']);
    expect(swapUpdate(d, DAY, d.promptId, dealFields(fixture('fx-005')))).toBeUndefined();
  });
  it('refuses once anyone has answered, once paired, and when there is no doc', () => {
    expect(swapUpdate(base('fx-004', { answered: { [B]: mark('fx-004', T0) } }), DAY, 'fx-004', next)).toBeUndefined();
    expect(swapUpdate(base('fx-004', { pairedAt: T0 }), DAY, 'fx-004', next)).toBeUndefined();
    expect(swapUpdate(undefined, DAY, 'fx-004', next)).toBeUndefined();
  });
  it('refuses to swap back to a prompt this day already showed', () => {
    const d = base('fx-001', { passed: ['fx-004'] });
    expect(swapUpdate(d, DAY, 'fx-001', dealFields(fixture('fx-004')))).toBeUndefined();
  });
  it('keeps a removed mark from blocking a swap', () => {
    expect(swapUpdate(base('fx-004', { answered: { [A]: null } }), DAY, 'fx-004', next)?.promptId).toBe('fx-001');
  });
});

describe('settleUpdate', () => {
  it('fills a doc created by an offline mark merge from the pinned prompt', () => {
    const out = settleUpdate({ answered: { [A]: mark('fx-006', T0) } }, DAY, lookup, dealFields(fixture('fx-001')))!;
    expect(out).toMatchObject({ v: 1, day: DAY, promptId: 'fx-006', form: 'text', depth: 2, passed: [], source: 'pack' });
    expect(out.answered[A]?.p).toBe('fx-006');
  });
  it('fills an empty doc from the fresh deal', () => {
    expect(settleUpdate({}, DAY, lookup, dealFields(fixture('fx-001')))?.promptId).toBe('fx-001');
    expect(settleUpdate({}, DAY, lookup, null)).toBeUndefined();
  });
  it('repairs a doc whose prompt differs from what the earliest answer pins', () => {
    // A answered fx-004 offline at T0; B swapped to fx-006 and answered it later.
    const d = base('fx-006', { passed: ['fx-004'], answered: { [A]: mark('fx-004', T0), [B]: mark('fx-006', T0 + H) } });
    const out = settleUpdate(d, DAY, lookup, null)!;
    expect(out.promptId).toBe('fx-004');
    expect(out.promptText).toBe(fixture('fx-004').text);
    expect(out.passed).toEqual([]);
    expect(settleUpdate(out, DAY, lookup, null)).toBeUndefined();
  });
  it('leaves a healthy doc alone and waits when the pinned prompt cannot be resolved', () => {
    expect(settleUpdate(base(), DAY, lookup, dealFields(fixture('fx-001')))).toBeUndefined();
    expect(settleUpdate(base('fx-004', { answered: { [A]: mark('fx-004', T0) } }), DAY, lookup, null)).toBeUndefined();
    expect(settleUpdate({ answered: { [A]: mark('gone-1', T0) } }, DAY, () => undefined, null)).toBeUndefined();
    expect(settleUpdate(undefined, DAY, lookup, null)).toBeUndefined();
  });
});

describe('pairUpdate', () => {
  const both = { [A]: mark('fx-004', T0), [B]: mark('fx-004', T0 + H) };
  it('sets pairedAt once and claims the pearl day of the later mark', () => {
    const out = pairUpdate(base('fx-004', { answered: both }), DAY, [], T0 + 2 * H)!;
    expect(out).toMatchObject({ pairedAt: T0 + 2 * H, pearlDay: DAY });
    expect(pairUpdate(out, DAY, [], T0 + 3 * H)).toBeUndefined();
  });
  it('gives no pearl day when the answers were far apart', () => {
    const far = { [A]: mark('fx-004', T0 - 40 * H, '2026-12-18'), [B]: mark('fx-004', T0) };
    expect(pairUpdate(base('fx-004', { answered: far }), DAY, [], T0)?.pearlDay).toBeNull();
  });
  it('pairing three backlog questions in one day yields one pearl day', () => {
    const mk = (id: string): TideDay => ({ ...newDay(id, fixture('fx-004')), answered: both });
    let all = [mk('2026-12-17'), mk('2026-12-18'), mk('2026-12-19')];
    for (const d of [...all]) {
      const out = pairUpdate(d, d.day, all, T0 + 2 * H)!;
      all = all.map((x) => (x.day === d.day ? out : x));
    }
    expect(all.map((d) => d.pearlDay)).toEqual([DAY, null, null]);
    expect(all.every((d) => d.pairedAt)).toBe(true);
  });
  it('does not pair on one answer or on answers to different prompts', () => {
    expect(pairUpdate(base('fx-004', { answered: { [A]: mark('fx-004', T0) } }), DAY, [], T0)).toBeUndefined();
    const split = { [A]: mark('fx-004', T0), [B]: mark('fx-006', T0 + H) };
    expect(pairUpdate(base('fx-004', { answered: split }), DAY, [], T0)).toBeUndefined();
  });
});
