import { describe, expect, it } from 'vitest';
import type { CareEntry, CareItem } from '@/kits/pet-cove-kit';
import { endedPauses, pausesOf, quietDays } from './pauses';
import type { Pause } from './pauses';

const TODAY = '2026-03-10';
const item = (over: Partial<CareItem> = {}): CareItem =>
  ({ id: 'g1', owner: 'me', mode: 'mine', module: 'pet-goals', title: 'Hum', icon: '🐚', kind: 'goal', schedule: { kind: 'daily' }, share: 'me', createdAt: 0, ...over }) as CareItem;
const done = (day: string): CareEntry => ({ id: `e${day}`, refId: 'g1', by: 'me', day, at: 0 }) as CareEntry;
const quiet = (i: CareItem, pauses: Pause[], entries: CareEntry[] = [], low: string[] = []): { resting: string[]; held: string[] } => {
  const q = quietDays(i, entries, pauses, new Set(low), TODAY);
  return { resting: [...q.resting].sort(), held: [...q.held].sort() };
};

describe('quietDays', () => {
  it('starts a rest on its first day, not at the beginning of time', () => {
    expect(quiet(item({ pausedUntil: '2026-03-15' }), [{ itemId: 'g1', from: '2026-03-08', until: '2026-03-15' }]))
      .toEqual({ resting: ['2026-03-08', '2026-03-09', TODAY], held: ['2026-03-08', '2026-03-09', TODAY] });
  });
  it('holds a "Not today" out of the rhythm but draws it as an open day', () => {
    expect(quiet(item(), [{ itemId: 'g1', from: '2026-03-07', until: '2026-03-08', aside: true }])).toEqual({ resting: [], held: ['2026-03-07'] });
  });
  it('lets a dive during a pause count, and leaves Low Tide to the kit', () => {
    expect(quiet(item(), [{ itemId: 'g1', from: '2026-03-05', until: '2026-03-07' }], [done('2026-03-05'), done('2026-03-01')], ['2026-03-01']))
      .toEqual({ resting: ['2026-03-01', '2026-03-05', '2026-03-06'], held: ['2026-03-01', '2026-03-06'] });
  });
  it('claims no more than today for a pause nobody noted', () => {
    expect(quiet(item({ pausedUntil: '2026-03-20' }), [])).toEqual({ resting: [TODAY], held: [TODAY] });
    expect(quiet(item({ pausedUntil: '2026-03-11' }), [])).toEqual({ resting: [], held: [TODAY] });
    expect(quiet(item({ pausedUntil: TODAY }), [])).toEqual({ resting: [], held: [] });
  });
  it('finds pauses noted under an id the goal had before', () => {
    const p: Pause = { itemId: 'old', from: '2026-03-09', until: TODAY, aside: true };
    expect(pausesOf(item({ prevIds: ['old'] }), [p, { ...p, itemId: 'other' }])).toEqual([p]);
  });
});

describe('endedPauses', () => {
  it('drops what began today, shortens what began earlier, and leaves the past alone', () => {
    const now: Pause = { itemId: 'g1', from: TODAY, until: '2026-03-11', aside: true };
    const running: Pause = { itemId: 'g1', from: '2026-03-04', until: '2026-03-20' };
    const past: Pause = { itemId: 'g1', from: '2026-02-01', until: '2026-02-05' };
    expect(endedPauses(item(), [now, running, past], TODAY)).toEqual({ drop: [now], shorten: [running] });
  });
});
