import { describe, expect, it } from 'vitest';
import { allowed, dealCap, effectiveDepth, isHeavy, jointOn, topicsOn } from './consent';
import { firstWeekEnd } from './dealer';
import { addDays } from './days';
import { prompt } from './fixtures';

const at = { effective: 3 as const, diveAgreed: false, today: '2026-12-25' };

describe('depth', () => {
  it('is the lower of two dials, with Wade for a missing one', () => {
    expect(effectiveDepth(3, 1)).toBe(1);
    expect(effectiveDepth(1, 3)).toBe(1);
    expect(effectiveDepth(3, undefined)).toBe(2);
    expect(effectiveDepth(undefined, undefined)).toBe(2);
    expect(effectiveDepth(7, 3)).toBe(2);
    expect(effectiveDepth(4, 3)).toBe(2);
  });
  it('is my own dial when nobody else is aboard', () => {
    expect(effectiveDepth(3, null)).toBe(3);
    expect(effectiveDepth(undefined, null)).toBe(2);
  });
  it('clamps deals: feature ceiling, single deals, short sessions', () => {
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 2 }, at)).toBe(2);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4 }, at)).toBe(3);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 5 }, at)).toBe(2);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 10 }, at)).toBe(3);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 25 }, { ...at, effective: 1 })).toBe(1);
  });
  it('reaches Dive only with an agreed pact, dive: true and 15 minutes', () => {
    const yes = { ...at, effective: 1 as const, diveAgreed: true };
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 15, dive: true }, yes)).toBe(4);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 15 }, yes)).toBe(1);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 15, dive: true }, { ...yes, diveAgreed: false })).toBe(1);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 4, minutes: 10, dive: true }, yes)).toBe(1);
    expect(dealCap({ seed: 's', packs: ['x'], maxDepth: 3, minutes: 25, dive: true }, yes)).toBe(3);
  });
  it('keeps the first week shallow for daily deals only', () => {
    const end = firstWeekEnd([Date.UTC(2026, 11, 1, 9), Date.UTC(2026, 11, 20, 23, 30)]);
    expect(end).toBe('2026-12-27');
    const week = { ...at, firstWeekEnds: end };
    expect(dealCap({ seed: 's', kind: 'daily', maxDepth: 3 }, week)).toBe(1);
    expect(dealCap({ seed: 's', kind: 'daily', maxDepth: 3 }, { ...week, today: '2026-12-27' })).toBe(3);
    expect(dealCap({ seed: 's', kind: 'deck', maxDepth: 3 }, week)).toBe(3);
  });
  it('counts the first week in one time zone, whatever the phone is set to', () => {
    const was = process.env.TZ;
    try {
      const ends = ['Pacific/Auckland', 'Europe/Berlin', 'America/Los_Angeles'].map((tz) => {
        process.env.TZ = tz;
        return firstWeekEnd([Date.UTC(2026, 11, 20, 23, 30)]);
      });
      expect(ends).toEqual(Array(3).fill(addDays('2026-12-20', 7)));
    } finally {
      if (was === undefined) delete process.env.TZ;
      else process.env.TZ = was;
    }
    expect(firstWeekEnd([])).toBeUndefined();
  });
  it('calls Swim and Dive heavy', () => {
    expect([1, 2, 3, 4].map((d) => isHeavy({ depth: d as 1 }))).toEqual([false, false, true, true]);
  });
});

describe('topics', () => {
  it('needs both switches for a default-off topic', () => {
    expect(jointOn('money', { money: true }, {})).toBe(false);
    expect(jointOn('money', {}, { money: true })).toBe(false);
    expect(jointOn('money', { money: true }, { money: true })).toBe(true);
    expect(jointOn('money', { money: true }, null)).toBe(true);
  });
  it('closes a default-on topic when either switch is off', () => {
    expect(jointOn('home', undefined, undefined)).toBe(true);
    expect(jointOn('home', { home: false }, {})).toBe(false);
    expect(jointOn('home', {}, { home: false })).toBe(false);
    expect(topicsOn(undefined, undefined).sort()).toEqual(['future', 'home', 'work']);
  });
  it('allows a prompt only when every tag is on, unmuted and it is not retired or too deep', () => {
    const p = prompt('x', { depth: 2, topics: ['home', 'future'] });
    const ctx = { cap: 2 as const, topicsOn: ['home', 'future'] as const, mutes: [], retired: [] };
    expect(allowed(p, ctx)).toBe(true);
    expect(allowed(p, { ...ctx, cap: 1 })).toBe(false);
    expect(allowed(p, { ...ctx, topicsOn: ['home'] })).toBe(false);
    expect(allowed(p, { ...ctx, mutes: ['future'] })).toBe(false);
    expect(allowed(p, { ...ctx, retired: ['x'] })).toBe(false);
    expect(allowed(p, { ...ctx, retired: new Set(['x']) })).toBe(false);
  });
});
