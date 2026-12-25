import { describe, expect, test } from 'vitest';
import { rng } from '@/core/gamekit';
import { RECIPES, bundle } from './bundles';
import { CELL_COUNT, emptyBoard, fitsAnywhere, packBoard, unpackBoard } from './deck';
import { deal, finalDelivery, makePile, peekNextTray } from './pile';
import { blankCore, newRun, place, trayFits } from './rules';
import type { CoreState } from './types';

const sorted = (codes: number[]) => [...codes].sort((a, b) => a - b);
const trayCodes = (core: CoreState) => core.tray.flatMap((s) => (s ? [s.code] : []));

describe('makePile', () => {
  test('frozen vectors: both phones build this exact pile', () => {
    expect(makePile(12345, 0, 'standard')).toEqual([4, 7, 12, 2, 7, 2, 13, 21, 1, 24, 20, 4, 4, 7, 12, 10, 28, 11]);
    expect(makePile(12345, 1, 'standard')).toEqual([24, 12, 6, 25, 5, 20, 3, 10, 12, 11, 4, 2, 21, 6, 4, 16, 1, 9]);
    expect(makePile(12345, 0, 'choppy')).toEqual([12, 11, 2, 8, 30, 22, 4, 38, 11, 12, 14, 1, 6, 4, 19, 31, 25, 39]);
  });

  test('every pile matches its recipe', () => {
    for (const recipe of ['standard', 'choppy'] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const counts = new Map<string, number>();
        for (const code of makePile(seed, seed % 3, recipe)) {
          const { family } = bundle(code);
          counts.set(family, (counts.get(family) ?? 0) + 1);
        }
        expect(Object.fromEntries(counts)).toEqual(Object.fromEntries(RECIPES[recipe]));
      }
    }
  });
});

describe('dealing', () => {
  test('a new run deals four from the front of the pile', () => {
    const pile = makePile(12345, 0, 'standard');
    const core = newRun({ seed: 12345, recipe: 'standard', rotation: false, limit: null });
    expect(trayCodes(core)).toEqual(pile.slice(0, 4));
    expect(core.pile).toEqual(pile.slice(4));
    expect(core.dealt).toBe(4);
  });

  test('fit promise over random decks', () => {
    const r = rng('fit-promise');
    let swaps = 0;
    let hopeless = 0;
    for (let n = 0; n < 400; n++) {
      const board = emptyBoard();
      const empties = r.int(1, 14);
      for (let i = 0; i < CELL_COUNT; i++) board[i] = 1;
      for (const i of r.sample([...Array(CELL_COUNT).keys()], empties)) board[i] = 0;
      const core = blankCore({ seed: n + 1, recipe: n % 2 ? 'choppy' : 'standard', rotation: n % 3 === 0, limit: null });
      core.board = packBoard(board);
      const before = sorted(core.pile);
      const front = core.pile.slice(0, 4);
      deal(core, board);
      const fitsRaw = (code: number) => fitsAnywhere(board, code, false);
      const tray = trayCodes(core);
      expect(tray.some(fitsRaw) || !core.pile.some(fitsRaw)).toBe(true);
      expect(sorted([...tray, ...core.pile])).toEqual(before);
      expect(tray.slice(1)).toEqual(front.slice(1));
      if (core.swaps) {
        swaps += 1;
        expect(core.swaps).toBe(1);
        expect(core.tray[0]!.swapped).toBe(true);
        expect(fitsRaw(tray[0]!)).toBe(true);
        expect(front.some(fitsRaw)).toBe(false);
        expect(core.pile).toContain(front[0]);
      } else {
        expect(tray).toEqual(front);
        if (!tray.some(fitsRaw)) hopeless += 1;
      }
    }
    expect(swaps).toBeGreaterThan(20);
    expect(swaps + hopeless).toBeLessThan(400);
  });

  test('swap keeps the owner of slot 0 on the Shared Deck', () => {
    const board = emptyBoard().fill(1);
    board[0] = 0; // only a peg fits
    const core = blankCore({ seed: 12345, recipe: 'standard', rotation: false, limit: null });
    deal(core, board, 1);
    expect(core.tray[0]).toEqual({ code: 1, owner: 1, swapped: true });
    expect(core.tray.map((s) => s!.owner)).toEqual([1, 1, 0, 0]);
    expect(core.pile[8 - 4]).toBe(4); // the displaced slat sits where the peg was
  });
});

/** Lays whatever fits first, clearing the deck by hand so the run can go on. */
function drain(core: CoreState): CoreState {
  let cur = core;
  while (cur.status === 'playing') {
    cur = { ...cur, board: packBoard(emptyBoard()) };
    const slot = cur.tray.findIndex((s) => s !== null);
    cur = place(cur, slot, 0, 0).core;
  }
  return cur;
}

describe('limit, restock and preview', () => {
  test('Deck of 20 deals 18 from the first pile, 2 from the second, then stops', () => {
    let core = newRun({ seed: 7, recipe: 'standard', rotation: false, limit: 20 });
    expect(core.pile).toHaveLength(14);
    expect(finalDelivery(core)).toEqual(makePile(7, 1, 'standard').slice(0, 2));
    core = drain(core);
    expect(core).toMatchObject({ status: 'complete', dealt: 20, placed: 20, pileNo: 1, pile: [] });
    expect(finalDelivery(core)).toEqual([]);
  });

  test('two runs on one seed receive the same 20 bundles', () => {
    const seen = [0, 1].map(() => {
      let core = newRun({ seed: 99, recipe: 'standard', rotation: false, limit: 20 });
      const got: number[] = [];
      while (core.status === 'playing') {
        core = { ...core, board: packBoard(emptyBoard()) };
        const slot = core.tray.findIndex((s) => s !== null);
        got.push(core.tray[slot]!.code);
        core = place(core, slot, 0, 0).core;
      }
      return got;
    });
    expect(seen[0]).toHaveLength(20);
    expect(seen[1]).toEqual(seen[0]);
  });

  test('peekNextTray equals the next deal when nothing swaps, across a restock', () => {
    let core = newRun({ seed: 31, recipe: 'choppy', rotation: false, limit: null });
    for (let tray = 0; tray < 12; tray++) {
      const next = peekNextTray(core);
      expect(next).toHaveLength(4);
      for (let i = 0; i < 4; i++) {
        core = { ...core, board: packBoard(emptyBoard()) };
        core = place(core, i, 0, 0).core;
      }
      expect(trayCodes(core)).toEqual(next);
      expect(core.pile.length).toBeGreaterThan(0);
    }
    expect(core.pileNo).toBe(2);
    expect(core.dealt).toBe(52);
  });

  test('a limited run previews only what is left', () => {
    let core = newRun({ seed: 5, recipe: 'standard', rotation: false, limit: 20 });
    for (let i = 0; i < 12; i++) core = place({ ...core, board: packBoard(emptyBoard()) }, i % 4, 0, 0).core;
    expect(core.dealt).toBe(16);
    expect(peekNextTray(core)).toEqual([...core.pile, ...makePile(5, 1, 'standard').slice(0, 2)]);
    for (let i = 0; i < 4; i++) core = place({ ...core, board: packBoard(emptyBoard()) }, i, 0, 0).core;
    expect(core.dealt).toBe(20);
    expect(peekNextTray(core)).toEqual([]);
  });

  test('no deal ever leaves a playable run without a legal bundle in calm', () => {
    const core = newRun({ seed: 8, recipe: 'standard', rotation: true, limit: null });
    expect(trayFits(core, unpackBoard(core.board)).every(Boolean)).toBe(true);
  });
});
