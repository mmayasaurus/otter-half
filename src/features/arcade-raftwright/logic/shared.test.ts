import { describe, expect, test } from 'vitest';
import { emptyBoard, packBoard, unpackBoard } from './deck';
import { liveMarks, tapMark, type MarkOwner } from './marks';
import { RuleError } from './rules';
import {
  canUndoShared, countsAsJointWin, isUnseenMove, launchShared, launchedDeck, mergeComfort, missedLaunch, newSharedDeck, placeShared, seatOf, traySplit, undoShared, unsettledLaunches, whyNot,
} from './shared';
import { otherSeat, type MarksDoc, type Seat, type SharedDeckDoc } from './types';

const fresh = (over: Partial<SharedDeckDoc> = {}): SharedDeckDoc =>
  ({ ...newSharedDeck({ deckNo: 1, seed: 12345, seats: ['ann', 'ben'], comfort: 'rolling', at: 1000 }), ...over });

const reason = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    if (error instanceof RuleError) return error.reason;
    throw error;
  }
  return 'none';
};

function onBoard(doc: SharedDeckDoc, board = emptyBoard()): SharedDeckDoc {
  return { ...doc, core: { ...doc.core, board: packBoard(board) } };
}

/** The mover lays their first bundle at the top left of a cleared deck. */
function step(doc: SharedDeckDoc): { doc: SharedDeckDoc; seat: Seat; dealt: boolean } {
  const seat = doc.turn!;
  const slot = doc.core.tray.findIndex((s) => s?.owner === seat);
  const out = placeShared(onBoard(doc), seat, slot, 0, 0, { at: 2000 });
  return { doc: out.doc, seat, dealt: out.info.dealt };
}

test('comfort is the calmer of the two', () => {
  expect(mergeComfort('calm', 'choppy')).toBe('calm');
  expect(mergeComfort('choppy', 'rolling')).toBe('rolling');
  expect(mergeComfort('rolling', 'rolling')).toBe('rolling');
  expect(mergeComfort('choppy', 'choppy')).toBe('choppy');
  const deck = (comfort: 'calm' | 'rolling' | 'choppy') => newSharedDeck({ deckNo: 1, seed: 1, seats: ['a', 'b'], comfort, at: 0 }).core;
  expect(deck('calm')).toMatchObject({ rotation: true, recipe: 'standard', limit: null });
  expect(deck('rolling')).toMatchObject({ rotation: false, recipe: 'standard' });
  expect(deck('choppy')).toMatchObject({ rotation: false, recipe: 'choppy' });
});

describe('turn order and the split tray', () => {
  test('A, B, A, B, deal, A … and the first mover owns slots 0 and 1', () => {
    let doc = fresh();
    expect(doc.turn).toBe(0);
    expect(doc.core.tray.map((s) => s!.owner)).toEqual([0, 0, 1, 1]);
    const order: Seat[] = [];
    for (let i = 0; i < 12; i++) {
      const out = step(doc);
      order.push(out.seat);
      expect(out.dealt).toBe(i % 4 === 3);
      doc = out.doc;
      if (out.dealt) {
        const first = doc.turn!;
        expect(doc.core.tray.map((s) => s!.owner)).toEqual([first, first, 1 - first, 1 - first]);
      }
    }
    expect(order).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
    expect(doc).toMatchObject({ moveNo: 12, placedBy: [6, 6] });
  });

  test('nobody can use the other half, or play out of turn', () => {
    const doc = fresh();
    expect(whyNot(doc, 0, 0)).toBeNull();
    expect(reason(() => placeShared(doc, 1, 0, 0, 0, { at: 1 }))).toBe('not-yours');
    expect(reason(() => placeShared(doc, 1, 2, 0, 0, { at: 1 }))).toBe('not-your-turn');
    expect(reason(() => placeShared(doc, 0, 2, 0, 0, { at: 1 }))).toBe('not-yours');
    expect(reason(() => placeShared({ ...doc, rulesVersion: 99 }, 0, 0, 0, 0, { at: 1 }))).toBe('rules-version');
  });

  /** Only single cells are free and no line is full, so nothing but pegs fits. */
  function pegDeck(tray: Array<[number, Seat] | null>): SharedDeckDoc {
    const board = emptyBoard().map((_, i) => ((i % 7) + Math.floor(i / 7)) % 2); // a checkerboard
    const doc = onBoard(fresh(), board);
    return { ...doc, core: { ...doc.core, tray: tray.map((t) => (t ? { code: t[0], owner: t[1] } : null)) } };
  }

  test('a seat whose bundles do not fit is skipped, then gets its turn back', () => {
    const doc = pegDeck([[1, 0], [1, 0], [12, 1], [12, 1]]);
    const a = placeShared(doc, 0, 0, 2, 0, { at: 1 }).doc;
    expect(a.turn).toBe(0);
    expect(a.core.status).toBe('playing');
    const opened = onBoard(a);
    const b = placeShared(opened, 0, 1, 6, 8, { at: 2 }).doc;
    expect(b.turn).toBe(1);
  });

  test('both blocked means stuck and nobody to move', () => {
    const out = placeShared(pegDeck([[1, 0], [12, 0], [12, 1], null]), 0, 0, 2, 0, { at: 1 }).doc;
    expect(out.turn).toBeNull();
    expect(out.core.status).toBe('stuck');
    expect(canUndoShared(out, 0)).toBe(true);
    expect(canUndoShared(out, 1)).toBe(false);
  });
});

describe('undo', () => {
  test('restores the deck, the turn and the counters; only the last placer, only once', () => {
    let doc = fresh();
    for (let i = 0; i < 3; i++) doc = step(doc).doc;
    const before = onBoard(doc);
    const placed = placeShared(before, 1, before.core.tray.findIndex((s) => s?.owner === 1), 2, 3, { at: 5 });
    expect(placed.info.dealt).toBe(true); // across a deal
    expect(reason(() => undoShared(placed.doc, 0, 6))).toBe('no-undo');
    const { doc: back, lashed } = undoShared(placed.doc, 1, 6);
    expect(lashed).toBe(false);
    expect(back.core).toEqual(before.core);
    expect(back).toMatchObject({ turn: 1, placedBy: before.placedBy, lashesBy: before.lashesBy, moveNo: before.moveNo + 2, undo: null });
    expect(back.last).toMatchObject({ kind: 'undo', seat: 1, moveNo: before.moveNo + 2 });
    expect(reason(() => undoShared(back, 1, 7))).toBe('no-undo');
  });

  test('says when a section has to come back out of the fleet', () => {
    const board = emptyBoard();
    for (let c = 1; c < 7; c++) board[4 * 7 + c] = 1;
    for (let r = 0; r < 9; r++) if (r !== 4) board[r * 7] = 1;
    const doc = onBoard(fresh(), board);
    doc.core.tray[0] = { code: 1, owner: 0 };
    const placed = placeShared(doc, 0, 0, 0, 4, { at: 1 }).doc;
    expect(placed.last).toMatchObject({ lash: true, rows: [4], cols: [0] });
    expect(placed.lashesBy).toEqual([1, 0]);
    expect(undoShared(placed, 0, 2)).toMatchObject({ lashed: true, doc: { lashesBy: [0, 0] } });
  });
});

describe('launch', () => {
  test('finishes the deck once and closes undo', () => {
    const doc = launchShared(step(fresh()).doc, 9000, true);
    expect(doc).toMatchObject({ turn: null, undo: null, finishedAt: 9000, record: true, core: { status: 'finished' } });
    expect(reason(() => launchShared(doc, 1, false))).toBe('not-playing');
    expect(whyNot(doc, 0, 0)).toBe('not-playing');
    expect(launchShared(fresh({ rulesVersion: 0 }), 1, false).core.status).toBe('finished');
    expect(reason(() => launchShared(fresh({ rulesVersion: 2 }), 1, false))).toBe('rules-version');
  });

  test('counts as a joint win from five bundles each', () => {
    expect(countsAsJointWin(fresh({ placedBy: [5, 5] }))).toBe(true);
    expect(countsAsJointWin(fresh({ placedBy: [12, 4] }))).toBe(false);
  });

  test('every partner gets their share of a launch, also when the next deck has already begun', () => {
    const finished = launchShared(fresh({ deckNo: 3, placedBy: [5, 6] }), 2000, false);
    expect(unsettledLaunches(undefined, 0)).toEqual([]);
    expect(unsettledLaunches(fresh({ deckNo: 3 }), 2)).toEqual([]);
    expect(unsettledLaunches(finished, 2)).toEqual([launchedDeck(finished)]);
    expect(launchedDeck(finished)).toMatchObject({ deckNo: 3, score: finished.core.score, counts: true });
    expect(unsettledLaunches(finished, 3)).toEqual([]);
    const next = newSharedDeck({ deckNo: 4, seed: 9, seats: ['ben', 'ann'], comfort: 'rolling', at: 3000, prev: launchedDeck(finished) });
    expect(unsettledLaunches(next, 2).map((d) => d.deckNo)).toEqual([3]);
    expect(unsettledLaunches(next, 3)).toEqual([]);
    // Two missed launches: the older one first.
    expect(unsettledLaunches(launchShared(next, 4000, false), 0).map((d) => [d.deckNo, d.counts])).toEqual([[3, true], [4, false]]);
  });

  test('a launch I never saw keeps its summary until I have seen it', () => {
    const finished = launchShared(fresh({ deckNo: 3, placedBy: [5, 6] }), 2000, true);
    const prev = launchedDeck(finished);
    expect(prev.facts).toEqual({ seats: ['ann', 'ben'], placedBy: [5, 6], lashes: 0, bestChain: 0, board: finished.core.board, record: true });
    const next = newSharedDeck({ deckNo: 4, seed: 9, seats: ['ben', 'ann'], comfort: 'rolling', at: 3000, prev });
    expect(missedLaunch(next, 2)).toEqual(prev);
    expect(missedLaunch(next, 3)).toBeNull();
    expect(missedLaunch(finished, 0)).toBeNull();
    // A deck replaced by an older app has no summary to show.
    expect(missedLaunch({ ...next, prev: { deckNo: 3, score: 10, counts: true } }, 0)).toBeNull();
  });

  test('a move is replayed on opening only when it is the partner\'s and new to me', () => {
    const none = { deckNo: 0, moveNo: 0 };
    expect(isUnseenMove(fresh(), 1, none)).toBe(false);
    const { doc } = step(fresh());
    const by = doc.last!.seat;
    const me = otherSeat(by);
    expect(isUnseenMove(doc, me, none)).toBe(true);
    expect(isUnseenMove(doc, me, { deckNo: doc.deckNo, moveNo: doc.moveNo })).toBe(false);
    expect(isUnseenMove(doc, me, { deckNo: doc.deckNo - 1, moveNo: 99 })).toBe(true);
    expect(isUnseenMove(doc, by, none)).toBe(false);
    expect(isUnseenMove(undoShared(doc, by, 5000).doc, me, none)).toBe(false);
  });

  test('seats and size', () => {
    expect([seatOf(fresh(), 'ann'), seatOf(fresh(), 'ben'), seatOf(fresh(), 'cat'), seatOf(fresh(), undefined)]).toEqual([0, 1, null, null]);
    let doc = fresh({ prev: launchedDeck(fresh()) });
    for (let i = 0; i < 9; i++) doc = step(doc).doc;
    expect(JSON.stringify(doc).length).toBeLessThan(2048);
  });
});

describe('emotes', () => {
  const deck = { deckNo: 3 };
  const tap = (doc: MarksDoc | null, cell: number, e: 'paw' | 'star', at: number, board = emptyBoard()) =>
    tapMark({ seat: 0, doc }, deck, board, cell, e, at);

  test('drop, change, lift, and a fourth replaces the oldest', () => {
    let doc = tap(null, 5, 'paw', 1)!.doc;
    expect(tap(doc, 5, 'star', 2)).toMatchObject({ change: 'changed', doc: { marks: [{ cell: 5, e: 'star' }] } });
    expect(tap(doc, 5, 'paw', 2)).toMatchObject({ change: 'removed', doc: { marks: [] } });
    for (const [cell, at] of [[6, 2], [7, 3], [8, 4]] as const) doc = tap(doc, cell, 'paw', at)!.doc;
    expect(doc.marks.map((m) => m.cell)).toEqual([6, 7, 8]);
  });

  test('only on empty cells, and only for their own deck', () => {
    const board = emptyBoard();
    board[5] = 2;
    expect(tap(null, 5, 'paw', 1, board)).toBeNull();
    const old: MarkOwner = { seat: 1, doc: { deckNo: 2, marks: [{ cell: 1, e: 'paw', at: 1 }] } };
    expect(liveMarks(old, deck)).toEqual([]);
  });

  test('covered by a bundle: gone for good, even though the line cleared', () => {
    const board = emptyBoard();
    for (let c = 1; c < 7; c++) board[c] = 1;
    board[62] = 1;
    const doc = onBoard(fresh({ deckNo: 3 }), board);
    doc.core.tray[0] = { code: 1, owner: 0 };
    const owner: MarkOwner = { seat: 1, doc: { deckNo: 3, marks: [{ cell: 0, e: 'paw', at: 7 }, { cell: 20, e: 'star', at: 8 }] } };
    const next = placeShared(doc, 0, 0, 0, 0, { at: 9, marks: [owner] }).doc;
    const after = unpackBoard(next.core.board);
    expect(after[0]).toBe(0);
    expect(liveMarks(owner, next, after).map((m) => m.cell)).toEqual([20]);
    // It stays gone after an undo, and old keys are dropped once their mark is.
    expect(undoShared(next, 0, 10).doc.swept).toEqual(['1.0.7']);
  });
});

describe('traySplit', () => {
  const owners = (list: Array<0 | 1 | null>) => ({
    ...newSharedDeck({ deckNo: 1, seed: 5, seats: ['a', 'b'], comfort: 'rolling', at: 0 }).core,
    tray: list.map((owner) => (owner === null ? null : { code: 1, owner })),
  });
  test('gives each seat its own two places on a full tray', () => {
    expect(traySplit(owners([0, 0, 1, 1]), 0)).toEqual({ mine: [0, 1], theirs: [2, 3] });
    expect(traySplit(owners([1, 1, 0, 0]), 0)).toEqual({ mine: [2, 3], theirs: [0, 1] });
  });
  test('keeps the places while the tray empties', () => {
    expect(traySplit(owners([null, 1, 0, null]), 1)).toEqual({ mine: [0, 1], theirs: [2, 3] });
    expect(traySplit(owners([null, null, 0, null]), 1)).toEqual({ mine: [0, 1], theirs: [2, 3] });
    expect(traySplit(owners([null, null, 0, null]), 0)).toEqual({ mine: [2, 3], theirs: [0, 1] });
  });
});
