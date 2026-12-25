import { describe, expect, it } from 'vitest';
import { ID, ROBIN, SAM, T0, commit, newDoc, playAll } from './fixtures/match';
import { peekDraw } from './fixtures/peekDraw';
import { pebbles } from './fixtures/pebbles';
import { planUndo, undoEligibility } from './machine';
import type { TableMatchDoc } from './types';

const take = (n: number) => ({ take: n });
const before = newDoc(pebbles, { pile: 20 });
const moved = commit(before, pebbles, SAM, take(2)).doc;
const at = T0 + 1000;
const seen = (doc: TableMatchDoc, n: number): TableMatchDoc => ({ ...doc, table: { ...doc.table, seen: { ...doc.table.seen, [ROBIN]: n } } });

describe('undoEligibility', () => {
  it('free while the partner has not looked', () => expect(undoEligibility(moved, SAM, at + 1, false, false)).toBe('free'));
  it('live for three seconds when both are here', () => {
    expect(undoEligibility(moved, SAM, at + 2999, true, false)).toBe('live');
    expect(undoEligibility(moved, SAM, at + 3000, true, false)).toBe('free');
  });
  it('gone, or a request, once it has been seen', () => {
    expect(undoEligibility(seen(moved, 1), SAM, at + 1, true, false)).toBe('no');
    expect(undoEligibility(seen(moved, 1), SAM, at + 1, true, true)).toBe('ask');
  });
  it('never for the partner, nor after their reply', () => {
    expect(undoEligibility(moved, ROBIN, at + 1, false, true)).toBe('no');
    expect(undoEligibility(commit(moved, pebbles, ROBIN, take(1)).doc, SAM, at + 1, false, true)).toBe('no');
  });
  it('never before a move, on the shelf, or after the end', () => {
    expect(undoEligibility(before, SAM, at, false, true)).toBe('no');
    expect(undoEligibility({ ...moved, table: { ...moved.table, shelvedBy: SAM } }, SAM, at, false, true)).toBe('no');
    expect(undoEligibility({ ...moved, status: 'finished' }, SAM, at, false, true)).toBe('no');
  });
  it('never after a move that showed something', () => {
    expect(undoEligibility(commit(newDoc(peekDraw, {}), peekDraw, SAM, { t: 'draw' }).doc, SAM, at, false, true)).toBe('no');
  });
});

describe('planUndo', () => {
  it('restores the position, keeps the number and gives the turn back', () => {
    const p = planUndo(moved, at + 50)!;
    expect(p.doc).toMatchObject({ turn: 0, moveCount: 1, updatedAt: at + 50, state: { line: '0 – 0' } });
    expect(p.doc.table).toMatchObject({ commitNo: 1, toMove: 0, liveBy: {}, lastRun: null, scores: [0, 0] });
    expect(p.doc.table.game).toEqual(before.table.game);
    expect(p.doc.table).not.toHaveProperty('back');
    expect(p.removed).toEqual([1]);
    expect(p.flippedTo).toEqual([SAM]);
  });
  it('never reuses a number', () => {
    const next = commit(planUndo(moved, at)!.doc, pebbles, SAM, take(1));
    expect(next.turns[0]!.n).toBe(2);
    expect(next.doc.table).toMatchObject({ commitNo: 2, lastRun: { from: 2, to: 2 } });
  });
  it('takes back a move together with the forced ones it caused', () => {
    const doc = playAll(newDoc(pebbles, { pile: 20, blocks: 3 }), pebbles, [[SAM, take(3)]]);
    expect(doc.table.commitNo).toBe(2);
    expect(planUndo(doc, at)!.removed).toEqual([1, 2]);
  });
  it('restores the earlier run inside an extra turn', () => {
    const one = commit(newDoc(pebbles, { pile: 20, again: 1 }), pebbles, SAM, take(1)).doc;
    const two = commit(one, pebbles, SAM, take(2)).doc;
    expect(planUndo(two, at)!.doc.table.lastRun).toEqual(one.table.lastRun);
  });
  it('has nothing to do without a snapshot', () => expect(planUndo(before, at)).toBeNull());
  it('is stored under the match id', () => expect(moved.seriesId).toBe(ID));
});
