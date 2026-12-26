import { describe, expect, it } from 'vitest';
import { DRIFT_MS, type PickDoc } from '../types';
import { ANA, BO, decided, pickOf, T0 } from './fixtures';
import { hubPicks, isDrifted, moveOf, todayPick } from './moves';

const strike = { lister: ANA, striker: BO };
const both = (p: PickDoc): string[] => [moveOf(p, ANA), moveOf(p, BO)];

describe('moveOf', () => {
  it('knows whose move every stage is', () => {
    expect(both(pickOf())).toEqual(['mine', 'mine']);
    for (const stage of ['swipe', 'runoff', 'rank'] as const) {
      expect(both(pickOf({ stage, halves: { [stage]: { [ANA]: 1 } } }))).toEqual(['theirs', 'mine']);
      expect(both(pickOf({ stage, halves: { [stage]: { [ANA]: 1, [BO]: 2 } } }))).toEqual(['none', 'none']);
    }
    expect(both(pickOf({ stage: 'list', strike }))).toEqual(['mine', 'theirs']);
    expect(both(pickOf({ stage: 'strike', strike }))).toEqual(['theirs', 'mine']);
    expect(both(pickOf({ stage: 'choose', strike }))).toEqual(['mine', 'theirs']);
    expect(both(pickOf({ stage: 'tide' }))).toEqual(['either', 'either']);
    expect(both(pickOf({ stage: 'none' }))).toEqual(['either', 'either']);
    expect(both(decided())).toEqual(['none', 'none']);
    expect(both(pickOf({ status: 'shelved' }))).toEqual(['none', 'none']);
  });
  it('does not count a half of an earlier stage', () => {
    expect(moveOf(pickOf({ stage: 'runoff', halves: { swipe: { [ANA]: 1, [BO]: 2 } } }), ANA)).toBe('mine');
  });
});

describe('the hub', () => {
  const theirs = pickOf({ id: 'theirs', halves: { swipe: { [ANA]: 1 } }, movedAt: T0 + 9 });
  const either = pickOf({ id: 'either', stage: 'tide', movedAt: T0 + 5 });
  const mineOld = pickOf({ id: 'mine-old', movedAt: T0 });
  const mineNew = pickOf({ id: 'mine-new', movedAt: T0 + 3 });
  it('puts my move first, then either, then theirs, newest first', () => {
    const { fresh, drifted } = hubPicks([theirs, either, mineOld, mineNew, decided(), pickOf({ id: 'gone', deletedAt: 1 })], ANA, T0 + 10);
    expect(fresh.map((p) => p.id)).toEqual(['mine-new', 'mine-old', 'either', 'theirs']);
    expect(drifted).toEqual([]);
  });
  it('lets a pick drift after 48 hours, not at 48 hours', () => {
    expect(isDrifted(mineOld, T0 + DRIFT_MS)).toBe(false);
    expect(isDrifted(mineOld, T0 + DRIFT_MS + 1)).toBe(true);
    expect(hubPicks([mineOld], ANA, T0 + DRIFT_MS + 1)).toMatchObject({ fresh: [], drifted: [{ id: 'mine-old' }] });
  });
  it('tells Home about my move, else my half, else nothing', () => {
    expect(todayPick([theirs, mineOld], ANA, T0 + 10)).toMatchObject({ pick: { id: 'mine-old' }, state: 'open' });
    expect(todayPick([theirs, either], ANA, T0 + 10)).toMatchObject({ pick: { id: 'theirs' }, state: 'saved-for-partner' });
    expect(todayPick([either], ANA, T0 + 10)).toBeNull();
    expect(todayPick([mineOld], ANA, T0 + DRIFT_MS + 1)).toBeNull();
  });
});
