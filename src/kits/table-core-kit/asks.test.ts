import { describe, expect, it } from 'vitest';
import { ROBIN, SAM, T0, commit, newDoc, playAll } from './fixtures/match';
import { pebbles } from './fixtures/pebbles';
import {
  awaiting, canOfferDraw, choresOf, commitFloor, floorMet, noteChores, planAnswer, planAskTakeback, planCallOff, planOfferDraw, planResign, planShelve, planUnshelve,
} from './machine';

const take = (n: number) => ({ take: n });
const now = T0 + 5000;
const start = newDoc(pebbles, { pile: 60 });
const one = commit(start, pebbles, SAM, take(1)).doc;
const rounds = (n: number) =>
  playAll(start, pebbles, Array.from({ length: n * 2 }, (_, i): [string, unknown] => [i % 2 ? ROBIN : SAM, take(1)]));

describe('draw offers', () => {
  it('can be made once per position', () => {
    const offered = planOfferDraw(one, SAM, now)!.doc;
    expect(offered.table).toMatchObject({ ask: { kind: 'draw', by: SAM, n: 1 }, drawAsked: { [SAM]: 1 } });
    expect(planOfferDraw(offered, ROBIN, now)).toBeNull();
    const declined = planAnswer(offered, ROBIN, 'draw', false, now)!.doc;
    expect(declined.table.ask).toBeUndefined();
    expect(canOfferDraw(declined, SAM)).toBe(false);
    expect(canOfferDraw(declined, ROBIN)).toBe(true);
    expect(canOfferDraw(commit(declined, pebbles, ROBIN, take(1)).doc, SAM)).toBe(true);
  });
  it('ends level when accepted, and only the other side can accept', () => {
    const offered = planOfferDraw(one, SAM, now)!.doc;
    expect(planAnswer(offered, SAM, 'draw', true, now)).toBeNull();
    expect(planAnswer(offered, SAM, 'draw', false, now)).not.toBeNull(); // "never mind"
    expect(planAnswer(offered, ROBIN, 'takeback', true, now)).toBeNull();
    const p = planAnswer(offered, ROBIN, 'draw', true, now)!;
    expect(p.outcome).toEqual({ kind: 'draw', reason: 'agreed' });
    expect(p.doc).toMatchObject({ status: 'finished', turn: null, finishedAt: now, result: { winner: 'draw', reason: 'agreed' } });
    expect(p.doc.table).not.toHaveProperty('ask');
  });
  it('is answered by simply playing on', () => {
    expect(commit(planOfferDraw(one, SAM, now)!.doc, pebbles, ROBIN, take(1)).doc.table.ask).toBeUndefined();
  });
});

describe('take-back requests', () => {
  const looked = { ...one, table: { ...one.table, seen: { [SAM]: 1, [ROBIN]: 1 } } };
  it('are for moves the partner has seen', () => {
    expect(planAskTakeback(one, SAM, now)).toBeNull();
    expect(planAskTakeback(looked, SAM, now)!.doc.table.ask).toEqual({ kind: 'takeback', by: SAM, at: now, n: 1 });
  });
  it('undo and count when granted', () => {
    const asked = planAskTakeback(looked, SAM, now)!.doc;
    const p = planAnswer(asked, ROBIN, 'takeback', true, now)!;
    expect(p.doc.table).toMatchObject({ commitNo: 1, toMove: 0, oops: { [SAM]: 1 } });
    expect(p.flippedTo).toEqual([SAM]);
    expect(planAnswer(asked, ROBIN, 'takeback', false, now)!.doc.table).toMatchObject({ toMove: 1, commitNo: 1 });
  });
});

describe('calling it', () => {
  it('knows the floor of each game', () => {
    expect(commitFloor('table-four-in-a-row', 'partner')).toBe(3);
    expect(commitFloor('table-mancala', 'team')).toBe(3);
    expect(commitFloor('table-go', 'partner', 'quick')).toBe(2);
  });
  it('puts a young match away without a result', () => {
    const p = planResign(rounds(2), SAM, now)!;
    expect(p).toMatchObject({ outcome: null, finished: false });
    expect(p.doc).toMatchObject({ status: 'abandoned', turn: null, result: { winner: 'nobody' } });
  });
  it('gives the other side the win once both have played enough', () => {
    const doc = rounds(3);
    expect(floorMet(doc)).toBe(true);
    expect(planResign(doc, SAM, now)!.outcome).toEqual({ kind: 'win', winner: 1, reason: 'called' });
    expect(planResign(doc, ROBIN, now)!.doc.result).toMatchObject({ winner: 0, reason: 'called' });
    expect(planResign({ ...doc, status: 'finished' }, SAM, now)).toBeNull();
  });
  it('survives a damaged document', () => {
    expect(planCallOff({ status: 'active', table: 'oops' } as never, now).doc).toMatchObject({ status: 'abandoned', table: 'oops' });
  });
});

describe('the Back Shelf', () => {
  it('stops the clock on both phones and starts it again', () => {
    const shelved = planShelve(one, SAM, now)!;
    expect(awaiting(shelved.doc)).toEqual([]);
    expect(shelved.flippedTo).toEqual([]);
    expect(planShelve(shelved.doc, ROBIN, now)).toBeNull();
    expect(planOfferDraw(shelved.doc, SAM, now)).toBeNull();
    const back = planUnshelve(shelved.doc, now)!;
    expect(back.flippedTo).toEqual([ROBIN]);
    expect(back.doc.table).not.toHaveProperty('shelvedBy');
    expect(planUnshelve(one, now)).toBeNull();
  });
});

describe('what a write owes the inboxes', () => {
  const looked = { ...one, table: { ...one.table, seen: { [SAM]: 1, [ROBIN]: 1 } } };
  it('clears an item only when its reader has nothing left to do', () => {
    expect(choresOf(null, start, SAM)).toEqual([]); // Sam starts: nobody to tell
    expect(choresOf(null, start, ROBIN)).toEqual(['turn']);
    expect(choresOf(start, one, SAM)).toEqual(['drop-turn', 'turn']);
    const offered = planOfferDraw(one, SAM, now)!.doc;
    expect(choresOf(one, offered, SAM)).toEqual(['ask']);
    expect(choresOf(offered, planAnswer(offered, ROBIN, 'draw', false, now)!.doc, ROBIN)).toEqual(['drop-ask']);
    expect(choresOf(offered, planAnswer(offered, ROBIN, 'draw', true, now)!.doc, ROBIN)).toEqual(['drop-ask', 'drop-turn', 'over']);
    const asked = planAskTakeback(looked, SAM, now)!.doc;
    expect(choresOf(asked, planAnswer(asked, ROBIN, 'takeback', true, now)!.doc, ROBIN)).toEqual(['drop-ask', 'drop-turn', 'turn']);
  });
  it('carries over what an earlier write never got done, while it still applies', () => {
    const open = { by: SAM, n: 1, at: now, do: ['drop-turn', 'turn'] as const };
    const offered = planOfferDraw(one, SAM, now)!.doc;
    expect(noteChores(one, offered, SAM, now, { ...open, do: [...open.do] })?.do).toEqual(['drop-turn', 'turn', 'ask']);
    expect(noteChores(one, offered, SAM, now, undefined)?.do).toEqual(['ask']);
    const shelved = planShelve(one, SAM, now)!.doc;
    expect(noteChores(one, shelved, SAM, now, { ...open, do: [...open.do] })?.do).toEqual(['drop-turn']);
  });
});
