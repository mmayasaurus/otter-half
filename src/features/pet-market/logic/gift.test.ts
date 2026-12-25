import { describe, expect, it } from 'vitest';
import type { OwnedItem } from '@/kits/pet-goods-kit';
import { cleanNote, clipNote, nextPendingStep, noteLength, partnerRows, pruneMarks, validateDeliverAt } from './gift';
import type { PendingWrap } from './types';

const MIN = 60_000;
const DAY = 86_400_000;
const T = 1_800_000_000_000;

describe('notes', () => {
  it('become one tidy line', () => {
    expect(cleanNote('  for \n\n the   shelf\t')).toBe('for the shelf');
    expect(cleanNote(' \n ')).toBeUndefined();
  });
  it('stop at 140 characters, counted as people do', () => {
    const otters = '🦦'.repeat(140);
    expect(cleanNote(otters)).toBe(otters);
    expect(noteLength(cleanNote(`${otters}🐚`) ?? '')).toBe(140);
    expect(clipNote(`${otters}x`)).toBe(otters);
  });
});

describe('delivery times', () => {
  it('run from ten minutes to sixty days', () => {
    expect(validateDeliverAt(T + 9 * MIN, T)).toBe('early');
    expect(validateDeliverAt(T + 10 * MIN, T)).toBe('ok');
    expect(validateDeliverAt(T + 60 * DAY, T)).toBe('ok');
    expect(validateDeliverAt(T + 61 * DAY, T)).toBe('late');
    expect(validateDeliverAt(Number.NaN, T)).toBe('early');
  });
});

describe('an interrupted gift', () => {
  const owned = (id: string, acquiredAt: number, itemId = 'hat', variant?: string): OwnedItem =>
    ({ id, itemId, owner: 'a', acquiredAt, via: 'market', ...(variant ? { variant } : {}) });
  const record = (patch: Partial<PendingWrap> = {}): PendingWrap => ({ itemId: 'hat', deliver: 'now', startedAt: T, ...patch });

  it('has nothing to do without a record', () => {
    expect(nextPendingStep(null, [], T)).toEqual({ step: 'none' });
  });
  it('leaves a very young one to the phone that may be sending it', () => {
    expect(nextPendingStep(record({ ownedId: 'o1' }), [owned('o1', T)], T + 4000)).toEqual({ step: 'wait', ms: 6000 });
  });
  it('sends what was paid for', () => {
    expect(nextPendingStep(record({ ownedId: 'o1', deliver: 'rainy-day' }), [owned('o1', T)], T + MIN)).toEqual({ step: 'send', ownedId: 'o1', deliver: 'rainy-day' });
  });
  it('sends at once when the chosen time has gone by or is too close', () => {
    const at = (ms: number) => nextPendingStep(record({ ownedId: 'o1', deliver: { at: ms } }), [owned('o1', T)], T + MIN);
    expect(at(T - DAY)).toMatchObject({ deliver: 'now' });
    expect(at(T + 5 * MIN)).toMatchObject({ deliver: 'now' });
    expect(at(T + DAY)).toMatchObject({ deliver: { at: T + DAY } });
  });
  it('never sends twice: a thing that left the stash is only marked', () => {
    expect(nextPendingStep(record({ ownedId: 'o1' }), [owned('o2', T + 1)], T + MIN)).toEqual({ step: 'finish' });
  });
  it('adopts a purchase that never got written down', () => {
    expect(nextPendingStep(record(), [owned('old', T - 1), owned('new', T + 5)], T + MIN)).toMatchObject({ step: 'send', ownedId: 'new' });
    expect(nextPendingStep(record({ variant: 'moss' }), [owned('x', T + 5)], T + MIN).step).toBe('wait');
    expect(nextPendingStep(record({ variant: 'moss' }), [owned('x', T + 5, 'hat', 'moss')], T + MIN).step).toBe('send');
  });
  it('drops a record that never led to a purchase', () => {
    expect(nextPendingStep(record(), [], T + 119_000).step).toBe('wait');
    expect(nextPendingStep(record(), [], T + 121_000)).toEqual({ step: 'clear' });
  });
});

describe('private marks', () => {
  const marks = {
    hat: { day: '2026-01-10', wish: true }, lamp: { day: '2026-01-12', wish: true },
    dish: { day: '2026-01-13', wish: false }, old: { day: '2025-12-30', wish: true }, ancient: { day: '2025-10-01', wish: true },
  };
  it('follow the live wishes, newest first, for two weeks', () => {
    expect(partnerRows(['scarf'], marks, '2026-01-14')).toEqual([
      { itemId: 'scarf' }, { itemId: 'lamp', wrappedOn: '2026-01-12' }, { itemId: 'hat', wrappedOn: '2026-01-10' },
    ]);
    expect(partnerRows([], { hat: { day: '2026-01-01', wish: true } }, '2026-01-15')).toHaveLength(1);
    expect(partnerRows([], { hat: { day: '2026-01-01', wish: true } }, '2026-01-16')).toHaveLength(0);
  });
  it('give way when the wish is live again', () => {
    expect(partnerRows(['hat'], marks, '2026-01-14').filter((r) => r.itemId === 'hat')).toEqual([{ itemId: 'hat' }]);
  });
  it('are dropped after sixty days', () => {
    expect(Object.keys(pruneMarks(marks, '2026-01-14'))).toEqual(['hat', 'lamp', 'dish', 'old']);
  });
});
