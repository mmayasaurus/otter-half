import { describe, expect, it } from 'vitest';
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { Seat } from '../types';
import { readBoardDocs, resolveBoard } from './board';
import type { Board } from './board';
import { makeCut } from './cut';
import { findSnap, planDrop } from './drop';
import type { DropInput, DropPlan, DropWrite } from './drop';
import { makeTable, scatterOffsets } from './table';

const cut = makeCut({ cols: 3, rows: 4, ch: 80, seed: 1 });
const table = makeTable(cut);
const scatter = scatterOffsets(cut, table, 1);
type Docs = Map<string, DropWrite['doc']>;

const resolve = (docs: Docs): Board => {
  const { links, anchors } = readBoardDocs(cut, [...docs].map(([id, data]) => ({ id, data })));
  return resolveBoard(cut, scatter, links, anchors);
};
const apply = (docs: Docs, plan: DropPlan): Docs => new Map([...docs, ...plan.writes.map((w) => [w.id, w.doc] as const)]);

function drop(docs: Docs, piece: number, ox: number, oy: number, more: Partial<DropInput> = {}): DropPlan {
  const b = resolve(docs);
  const group = b.of[piece];
  return planDrop(b, cut, table, { group, at: { ox, oy }, from: { ox: group.ox, oy: group.oy }, seat: 0, comfort: 'rolling', t: 1000, ...more });
}
const empty: Docs = new Map();

describe('tolerance', () => {
  it.each<[ComfortLevel, number, number]>([['calm', 30, 24], ['rolling', 22, 18], ['choppy', 16, 13]])(
    'is a box of the cell at %s: %i wide, %i high', (comfort, tx, ty) => {
      expect(drop(empty, 0, tx, -ty, { comfort }).snapped).toBe(true);
      expect(drop(empty, 0, tx + 1, 0, { comfort }).snapped).toBe(false);
      expect(drop(empty, 0, 0, ty + 1, { comfort }).snapped).toBe(false);
    });

  it('lets interior pieces into the empty frame only at calm', () => {
    expect(drop(empty, 4, 3, 3).snapped).toBe(false);
    const calm = drop(empty, 4, 3, 3, { comfort: 'calm' });
    expect(calm).toMatchObject({ snapped: true, placed: true, toFrame: true, ox: 0, oy: 0 });
    expect(calm.writes).toEqual([{ id: 'h4', doc: { h: 4, by: 0, t: 1000 } }]);
  });
});

describe('writes', () => {
  it('leaves one small note for a loose drop, and none for a wobble', () => {
    const plan = drop(empty, 4, 250.4, -20.6);
    expect(plan).toMatchObject({ snapped: false, joins: 0, ox: 250, oy: -21 });
    expect(plan.writes).toEqual([{ id: 'a4-0', doc: { p: 4, ox: 250, oy: -21, n: 1, t: 1000, by: 0 } }]);
    expect(drop(empty, 4, scatter[8] + 1, scatter[9] - 1).writes).toEqual([]);
    expect(drop(empty, 4, scatter[8] + 2, scatter[9]).writes).toHaveLength(1);
  });

  it('keeps the drop on the table', () => {
    expect(drop(empty, 4, 9999, 0).ox).toBe(table.right - 200);
  });

  it('joins a loose neighbour at its offset and notes the merged size', () => {
    const docs = apply(empty, drop(empty, 4, 150, 100));
    const plan = drop(docs, 5, 160, 95, { seat: 1, t: 2000 });
    // Pieces 4 and 5 share vertical edge 12.
    expect(plan.writes).toEqual([
      { id: 'e12', doc: { e: 12, by: 1, t: 2000 } },
      { id: 'a4-1', doc: { p: 4, ox: 150, oy: 100, n: 2, t: 2000, by: 1 } },
    ]);
    const after = resolve(apply(docs, plan));
    expect(after.of[5]).toMatchObject({ pieces: [4, 5], ox: 150, oy: 100 });
  });

  it('uses the lowest edge between two assemblies', () => {
    // Left column pair 0-3 and the pair 1-4 share edges 9 (0-1) and 11 (3-4).
    let docs = apply(empty, drop(empty, 0, 200, 300));
    docs = apply(docs, drop(docs, 3, 200, 300));
    docs = apply(docs, drop(docs, 1, -200, 300));
    docs = apply(docs, drop(docs, 4, -200, 300));
    const plan = drop(docs, 4, 204, 303);
    expect(plan.writes.map((w) => w.id)).toEqual(['e9', 'a0-0']);
    expect(plan.pieces).toEqual([0, 1, 3, 4]);
  });

  it('joins everything already lined up around the gap', () => {
    let docs = apply(empty, drop(empty, 0, 0, 0));
    docs = apply(docs, drop(docs, 2, 0, 0));
    // Piece 1 is a border piece: the frame wins the tie, and the placed neighbours are already in the frame.
    expect(drop(docs, 1, 5, 5).writes.map((w) => w.id)).toEqual(['h1']);
    // An interior piece reaches the frame through a neighbour, with one link however many it touches.
    docs = apply(apply(docs, drop(docs, 1, 0, 0)), drop(docs, 3, 0, 0));
    const inner = drop(docs, 4, 6, 2);
    expect(inner).toMatchObject({ placed: true, toFrame: false, joins: 1 });
    expect(inner.writes.map((w) => w.id)).toEqual(['e1']);
  });

  it('merges two loose neighbours at the same offset, and not one that is a unit off', () => {
    let docs = apply(empty, drop(empty, 3, 110, 200));
    docs = apply(docs, drop(docs, 5, 110, 200));
    const both = drop(docs, 4, 114, 199);
    expect(both.writes.map((w) => w.id)).toEqual(['e11', 'e12', 'a3-0']);
    docs = apply(docs, { ...both, writes: [] });
    docs.set('a5-0', { p: 5, ox: 111, oy: 200, n: 1, t: 5000, by: 0 });
    expect(drop(docs, 4, 109, 200).writes.map((w) => w.id)).toEqual(['e11', 'a3-0']);
  });

  it('never writes a word older than the one it replaces', () => {
    const docs: Docs = new Map([['a4-1', { p: 4, ox: 150, oy: 100, n: 1, t: 9000, by: 1 as Seat }]]);
    const plan = drop(docs, 4, 180, 200, { t: 1000 });
    expect(resolve(apply(docs, plan)).of[4]).toMatchObject({ ox: 180, oy: 200 });
  });
});

describe('choosing a target', () => {
  it('takes the nearest, then the frame, then the lowest piece', () => {
    let docs = apply(empty, drop(empty, 3, 110, 200));
    docs = apply(docs, drop(docs, 5, 120, 200));
    expect(drop(docs, 4, 118, 200).ox).toBe(120);
    expect(drop(docs, 4, 115, 200).ox).toBe(110);
    const placed = apply(empty, drop(empty, 0, 0, 0));
    expect(drop(placed, 1, 4, 4).toFrame).toBe(true);
  });

  it('skips a group the partner holds and a single hidden by the edges filter', () => {
    const docs = apply(empty, drop(empty, 4, 150, 100));
    expect(drop(docs, 5, 152, 100, { partnerHolds: 4 }).snapped).toBe(false);
    expect(drop(docs, 5, 152, 100, { hidden: new Set([4]) }).snapped).toBe(false);
    expect(drop(docs, 5, 152, 100, { hidden: new Set([7]) }).snapped).toBe(true);
    const b = resolve(docs);
    expect(findSnap(b, cut, { group: b.of[5], at: { ox: 152, oy: 100 }, comfort: 'rolling' })?.group?.id).toBe(4);
  });
});

describe('two phones', () => {
  it('ends up the same whichever drop lands first, and when one lands twice', () => {
    const a = drop(empty, 0, 0, 0, { seat: 0, t: 10 });
    const b = drop(empty, 11, 3, 1, { seat: 1, t: 11 });
    const ab = resolve(apply(apply(empty, a), b));
    const ba = resolve(apply(apply(empty, b), a));
    expect(ba).toEqual(ab);
    expect(resolve(apply(apply(apply(empty, a), b), a))).toEqual(ab);
    expect(ab.tally).toEqual([1, 1]);
  });

  it('does not let a stale single-piece drop drag an assembly away', () => {
    const start = apply(empty, drop(empty, 4, 150, 100, { t: 1 }));
    const joined = apply(start, drop(start, 5, 150, 100, { t: 2 }));
    const stale = drop(start, 4, -120, 400, { seat: 1, t: 50 });
    expect(resolve(apply(joined, stale)).of[4]).toMatchObject({ pieces: [4, 5], ox: 150, oy: 100 });
  });

  it('can always be solved: every piece dropped near home finishes the picture', () => {
    for (const comfort of ['calm', 'rolling', 'choppy'] as const) {
      let docs: Docs = empty;
      const order = [0, 1, 2, 3, 5, 6, 8, 9, 10, 11, 4, 7];
      order.forEach((p, i) => {
        docs = apply(docs, drop(docs, p, 7, -6, { comfort, seat: (i % 2) as Seat, t: i + 1 }));
      });
      const done = resolve(docs);
      expect(done).toMatchObject({ complete: true, joined: 12, tally: [6, 6] });
    }
  });
});
