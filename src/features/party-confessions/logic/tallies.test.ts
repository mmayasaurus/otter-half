import { describe, expect, it } from 'vitest';
import { countOps, counts, deckLines, NO_TALLIES, totalsLine } from './tallies';
import type { NeverSummary, WhichSummary } from './types';

const which: WhichSummary = {
  v: 1, kind: 'which', seats: ['ada', 'bo'], answered: 3, agreed: 2, contested: [2], liveliest: 2,
  titles: [{ step: 0, holder: 'ada', id: 'wch-1.ada', text: 'T1' }, { step: 1, holder: 'both', id: 'wch-2.both', text: 'T2' }],
  rows: [],
};
const session = { id: 's1', steps: [{ cardId: 'wch-1', text: 'one' }, { cardId: 'wch-2', text: 'two' }, { cardId: 'wch-3', text: 'three' }] };

describe('the guarded batch', () => {
  it('is guarded, counts only new titles and never overwrites who minted an old one', () => {
    const ops = countOps(which, session, 'bo', 99, (id) => id === 'wch-1.ada');
    expect(ops[0]).toEqual({ op: 'set', coll: 'party-confessions.counted', id: 's1', data: { at: 99, by: 'bo' }, opts: { ifRev: 0 } });
    const incs = ops.filter((o) => o.op === 'inc').map((o) => ('field' in o ? [o.field, o.by] : []));
    expect(incs).toEqual([['sessions', 1], ['whichAnswered', 3], ['whichAgreed', 2], ['titles', 1]]);
    expect(ops.filter((o) => o.op === 'merge')).toEqual([
      { op: 'merge', coll: 'party-confessions.titles', id: 'wch-1.ada', patch: { cardId: 'wch-1', holder: 'ada', text: 'T1', prompt: 'one', sessions: { s1: 99 }, firstSessionId: 's1', firstAt: 99, mintedBy: 'bo' } },
      { op: 'merge', coll: 'party-confessions.titles', id: 'wch-2.both', patch: { cardId: 'wch-2', holder: 'both', text: 'T2', prompt: 'two', sessions: { s1: 99 } } },
    ]);
  });
  it('counts calls and discoveries for the other deck', () => {
    const never: NeverSummary = { v: 1, kind: 'never', seats: ['ada', 'bo'], answered: 4, same: 0, insight: [3, 2], discoveries: 3, haveCount: [1, 1], rows: [] };
    const ops = countOps(never, session, 'ada', 1, () => true);
    expect(ops.slice(1).map((o) => ('field' in o ? [o.field, o.by] : []))).toEqual([['sessions', 1], ['neverAnswered', 4], ['called', 5], ['discoveries', 3]]);
    expect(counts(never)).toBe(true);
    expect(counts({ ...never, answered: 0 })).toBe(false);
  });
  it('writes the shared lines without a percentage', () => {
    const t = { ...NO_TALLIES, titles: 1, stories: 2, discoveries: 0, whichAnswered: 10, whichAgreed: 6, neverAnswered: 4, neverSame: 1, called: 5 };
    expect(totalsLine(t)).toBe('1 title · 2 stories queued · 0 discoveries');
    expect(deckLines(t)).toEqual(['Which Otter?: matched on 6 of 10', 'Never Have I Otter: matched on 1 of 4 · 5 called']);
    expect(deckLines(NO_TALLIES)).toEqual([]);
  });
});
