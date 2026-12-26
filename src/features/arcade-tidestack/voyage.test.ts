import { describe, expect, it } from 'vitest';
import { firstDoc, newVoyage, readWell, type CoopAction, type CoopOutcome } from './coop';
import { turnDriver } from './coopDriver';
import { IN } from './rules';
import { draftFor, effectsOf, newestVoyages, outcomeLine, stagesOfLast, voyageNumber, wellBadge } from './voyage';

const played = (seed: number, drops: number): readonly CoopAction[] => {
  const d = turnDriver({ start: newVoyage(seed), mine: '', theirs: '' });
  for (let i = 0; i < drops; i++) {
    d.tick([IN.DROP]);
    for (let s = 0; s < 30; s++) d.tick([]);
  }
  return d.actions;
};
const outcome = (over: Partial<CoopOutcome>): CoopOutcome => ({
  covered: [], tone: 1, cleared: [], pearlRows: 0, stageDone: 0, bailed: false, tideFrom: 0, tideTo: 0, ...over,
});

describe('voyages', () => {
  it('finds the newest voyages by number, not by name', () => {
    const docs = ['voyage-9', 'voyage-10', 'other', 'voyage-2'].map((id) => ({ id }));
    expect(newestVoyages(docs, 2).map((d) => d.id)).toEqual(['voyage-10', 'voyage-9']);
    expect(newestVoyages([], 2)).toEqual([]);
    expect(voyageNumber('voyage-x')).toBe(0);
  });

  it('gives a draft back only to the turn it belongs to', () => {
    const start = newVoyage(3);
    const draft = { wellId: 'voyage-1', baseRev: 4, actions: [...played(3, 2)] };
    expect(draftFor(draft, 'voyage-1', 4, start)).toBe(draft.actions);
    expect(draftFor(draft, 'voyage-1', 5, start)).toBeNull();
    expect(draftFor(draft, 'voyage-2', 4, start)).toBeNull();
    expect(draftFor(undefined, 'voyage-1', 4, start)).toBeNull();
    expect(draftFor({ ...draft, actions: [{ t: 'place', kind: 'pearl', rot: 0, x: 0, y: 9 }] }, 'voyage-1', 4, start)).toBeNull();
  });

  it('claims every stage the last turn finished, on either phone', () => {
    const last = { stageBefore: 3 } as NonNullable<ReturnType<typeof firstDoc>['last']>;
    expect(stagesOfLast({ status: 'sailing', stage: 3, last })).toEqual([]);
    expect(stagesOfLast({ status: 'sailing', stage: 5, last })).toEqual([3, 4]);
    expect(stagesOfLast({ status: 'arrived', stage: 10, last: { ...last, stageBefore: 10 } })).toEqual([10]);
    expect(stagesOfLast({ status: 'sailing', stage: 1 })).toEqual([]);
  });

  it('sums up what a pass did', () => {
    const before = { ...firstDoc(1, 'a'), stage: 4 };
    const after = { ...newVoyage(1), stage: 5 };
    expect(effectsOf(before, after, [outcome({ cleared: [0, 1], stageDone: 4 }), outcome({ cleared: [0] })]))
      .toEqual({ stages: [4], arrived: false, halfway: true, rows: 3 });
    expect(effectsOf({ ...before, stage: 5 }, after, []).halfway).toBe(false);
  });

  it('says what became of a pass, and leaves Home Cove to its own screen', () => {
    const effects = { stages: [], arrived: false, halfway: false, rows: 0 };
    expect(outcomeLine({ kind: 'passed', effects }, 'Pip')).toContain('Pip');
    expect(outcomeLine({ kind: 'passed', effects: { ...effects, arrived: true } }, 'Pip')).toBeUndefined();
    expect(outcomeLine({ kind: 'conflict' }, 'Pip')).toBeTruthy();
    expect(outcomeLine({ kind: 'offline' }, 'Pip')).toBeTruthy();
    expect(outcomeLine({ kind: 'busy' }, 'Pip')).toBeUndefined();
  });

  it('labels the lobby card', () => {
    const doc = firstDoc(3, 'me');
    const state = readWell(doc);
    expect(wellBadge(undefined, null, [], 'me')).toBeUndefined();
    expect(wellBadge(doc, state, [], 'me')).toBe('Your turn');
    expect(wellBadge(doc, state, played(3, 1), 'me')).toBe('Your turn');
    expect(wellBadge(doc, state, played(3, 3), 'me')).toBe('Ready to pass');
    expect(wellBadge(doc, state, [], 'you')).toBe('Stage 1 of 10');
    expect(wellBadge({ ...doc, status: 'arrived' }, state, [], 'me')).toBeUndefined();
  });
});
