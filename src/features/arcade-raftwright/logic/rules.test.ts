import { describe, expect, test } from 'vitest';
import { turnCycle } from './bundles';
import {
  CELL_COUNT, DECK, canPlace, cellsAt, emptyBoard, fitsAnywhere, fullLines, packBoard, unpackBoard, wouldComplete, type Board,
} from './deck';
import {
  RuleError, cloneCore, finishRun, isCoreState, lashDelta, newRun, place, scorePlacement, turnSlot,
} from './rules';
import type { CoreState } from './types';

const CODE = { peg: 1, twigFlat: 2, slatFlat: 4, sparFlat: 10, sparUp: 11, crate: 12 };

/** '#' filled, '.' empty; missing rows are empty. */
function boardOf(...rows: string[]): Board {
  const board = emptyBoard();
  rows.forEach((text, row) => [...text].forEach((ch, col) => {
    if (ch === '#') board[row * DECK.cols + col] = 1;
  }));
  return board;
}

/** Half the cells, no two free ones side by side: only pegs fit, and no line is full. */
function checkerboard(): Board {
  const board = emptyBoard();
  for (let i = 0; i < CELL_COUNT; i++) board[i] = ((i % 7) + Math.floor(i / 7)) % 2;
  return board;
}

function withTray(board: Board, codes: number[], extra: Partial<CoreState> = {}): CoreState {
  const core = newRun({ seed: 1, recipe: 'standard', rotation: false, limit: null });
  return { ...core, board: packBoard(board), tray: [0, 1, 2, 3].map((i) => (codes[i] ? { code: codes[i] } : null)), ...extra };
}

const reason = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    if (error instanceof RuleError) return error.reason;
    throw error;
  }
  return 'none';
};

describe('fit and lines', () => {
  test('bounds and overlap', () => {
    const board = boardOf('#');
    expect(canPlace(board, CODE.crate, 0, 0)).toBe(false);
    expect(canPlace(board, CODE.crate, 1, 0)).toBe(true);
    expect(canPlace(board, CODE.crate, 6, 0)).toBe(false);
    expect(canPlace(board, CODE.crate, 5, 7)).toBe(true);
    expect(canPlace(board, CODE.crate, 5, 8)).toBe(false);
    expect(canPlace(board, CODE.crate, -1, 3)).toBe(false);
  });

  test('fits anywhere, with and without turning', () => {
    const board = emptyBoard().fill(1);
    for (let row = 2; row < 6; row++) board[row * 7 + 3] = 0; // one standing gap of four
    expect(fitsAnywhere(board, CODE.sparUp, false)).toBe(true);
    expect(fitsAnywhere(board, CODE.sparFlat, false)).toBe(false);
    expect(fitsAnywhere(board, CODE.sparFlat, true)).toBe(true);
    expect(fitsAnywhere(board, CODE.crate, true)).toBe(false);
  });

  test('full rows and columns are found together', () => {
    const board = emptyBoard();
    for (let c = 0; c < 7; c++) board[4 * 7 + c] = 1;
    for (let r = 0; r < 9; r++) board[r * 7 + 2] = 1;
    expect(fullLines(board)).toEqual({ rows: [4], cols: [2] });
  });

  test('wouldComplete previews without touching the deck', () => {
    const board = boardOf('####');
    const before = board.slice();
    expect(wouldComplete(board, CODE.slatFlat, 4, 0)).toEqual({ rows: [0], cols: [] });
    expect(wouldComplete(board, CODE.slatFlat, 3, 0)).toEqual({ rows: [], cols: [] });
    expect(board).toEqual(before);
  });
});

describe('scoring, the worked examples', () => {
  test('a slat finishes one row: 73', () => {
    const { core, info } = place(withTray(boardOf('####', '#'), [CODE.slatFlat, CODE.peg]), 0, 4, 0);
    expect(info).toMatchObject({ points: 73, rows: [0], cols: [], lash: false, chain: 1, clearSailing: false });
    expect(core).toMatchObject({ score: 73, planks: 1, masts: 0, chain: 1, bestChain: 1, placed: 1 });
    expect([...unpackBoard(core.board)].filter(Boolean)).toHaveLength(1);
  });

  test('a standing spar finishes a column at chain 2: 144', () => {
    const board = emptyBoard();
    for (let r = 0; r < 5; r++) board[r * 7] = 1;
    board[6] = 1;
    const { core, info } = place(withTray(board, [CODE.sparUp, CODE.peg], { chain: 1, bestChain: 1, score: 73 }), 0, 0, 5);
    expect(info).toMatchObject({ points: 144, rows: [], cols: [0], chain: 2 });
    expect(core).toMatchObject({ score: 217, masts: 1, bestChain: 2 });
  });

  function crossBoard(): Board {
    const board = emptyBoard();
    for (let c = 2; c < 7; c++) board[4 * 7 + c] = 1; // row 4 waits for columns 0 and 1
    for (let r = 0; r < 9; r++) if (r !== 4 && r !== 5) board[r * 7] = 1; // column 0 waits for rows 4 and 5
    return board;
  }

  test('a crate finishes a row and a column: 439 and exactly one section', () => {
    const before = withTray(crossBoard(), [CODE.crate, CODE.peg]);
    const { core, info } = place(before, 0, 0, 4);
    expect(info).toMatchObject({ points: 439, rows: [4], cols: [0], lash: true, chain: 1 });
    expect(core).toMatchObject({ lashes: 1, planks: 1, masts: 1 });
    expect(lashDelta(before, core)).toBe(1);
    // Only the crate's spare cell is left: both lines went at once.
    expect([...unpackBoard(core.board)].map((v, i) => (v ? i : -1)).filter((i) => i >= 0)).toEqual([5 * 7 + 1]);
  });

  test('a standing spar finishes two rows: 214', () => {
    const board = boardOf('.######', '.######', '', '', '', '', '', '', '#');
    const { info } = place(withTray(board, [CODE.sparUp, CODE.peg]), 0, 0, 0);
    expect(info).toMatchObject({ points: 214, rows: [0, 1], cols: [], chain: 1, lash: false });
  });

  test('two rows and one column at chain 3 add 520 + 150 + 40', () => {
    const base = { rows: 2, cols: 1, clearSailing: false, fullOrder: false };
    expect(scorePlacement({ n: 0, chain: 3, ...base })).toBe(520 + 150 + 40);
  });

  test('two rows and a column still launch only one section', () => {
    const board = emptyBoard();
    for (const r of [4, 5]) for (let c = 1; c < 7; c++) board[r * 7 + c] = 1;
    for (let r = 0; r < 9; r++) if (r < 3 || r > 6) board[r * 7] = 1;
    const { core, info } = place(withTray(board, [CODE.sparUp, CODE.peg]), 0, 0, 3);
    expect(info).toMatchObject({ rows: [4, 5], cols: [0], points: 4 + 520 + 150 + 200 });
    expect(info.clearSailing).toBe(true);
    expect(core.lashes).toBe(1);
  });

  test('chain bonus is capped at five steps', () => {
    const at = (chain: number) => scorePlacement({ n: 1, rows: 1, cols: 0, chain, clearSailing: false, fullOrder: false });
    expect([1, 2, 6, 7, 20].map(at)).toEqual([71, 91, 171, 171, 171]);
  });

  test('a placement that clears nothing rests the chain', () => {
    const { core } = place(withTray(boardOf('#'), [CODE.peg, CODE.peg], { chain: 4, bestChain: 4 }), 0, 3, 3);
    expect(core).toMatchObject({ chain: 0, bestChain: 4, score: 1 });
  });

  test('clear sailing: +200', () => {
    const { info } = place(withTray(boardOf('####'), [CODE.slatFlat, CODE.peg]), 0, 4, 0);
    expect(info).toMatchObject({ points: 273, clearSailing: true });
  });

  test('full order: +100 once, on the twentieth bundle', () => {
    const core = withTray(boardOf('#'), [CODE.peg], { limit: 20, dealt: 20, placed: 19, pile: [] });
    const { core: end, info } = place(core, 0, 4, 4);
    expect(info).toMatchObject({ points: 101, fullOrder: true, dealt: false });
    expect(end.status).toBe('complete');
  });
});

describe('the end of a run', () => {
  test('stuck with bundles left', () => {
    const { core } = place(withTray(checkerboard(), [CODE.peg, CODE.crate, CODE.twigFlat]), 0, 0, 0);
    expect(core.status).toBe('stuck');
    expect(reason(() => place(core, 1, 0, 0))).toBe('not-playing');
    expect(finishRun(core).status).toBe('over');
  });

  test('calm is rescued by turning where rolling is stuck', () => {
    const board = checkerboard();
    for (let row = 2; row < 6; row++) board[row * 7 + 3] = 0; // a standing gap of four
    const hand = [CODE.peg, CODE.sparFlat];
    expect(place(withTray(board, hand), 0, 0, 0).core.status).toBe('stuck');
    expect(place(withTray(board, hand, { rotation: true }), 0, 0, 0).core.status).toBe('playing');
  });

  test('an empty tray is not the end: the fresh one decides', () => {
    const { core, info } = place(withTray(emptyBoard(), [CODE.peg]), 0, 0, 0);
    expect(info.dealt).toBe(true);
    expect(core.status).toBe('playing');
    expect(core.tray.every(Boolean)).toBe(true);
  });

  test('finishRun leaves a live run alone', () => {
    const core = newRun({ seed: 1, recipe: 'standard', rotation: false, limit: null });
    expect(finishRun(core)).toBe(core);
  });
});

describe('turning', () => {
  test('only in calm, and only within the same bundle', () => {
    const rolling = withTray(emptyBoard(), [13]);
    expect(turnSlot(rolling, 0)).toBe(rolling);
    expect(reason(() => place(rolling, 0, 0, 0, 14))).toBe('bad-turn');
    const calm = withTray(emptyBoard(), [13], { rotation: true });
    expect(turnSlot(calm, 0).tray[0]!.code).toBe(14);
    expect(place(calm, 0, 0, 0, 15).info.code).toBe(15);
    expect(reason(() => place(calm, 0, 0, 0, 17))).toBe('bad-turn');
    expect(turnCycle(13).reduce((c) => turnSlot(c, 0), calm).tray[0]!.code).toBe(13);
  });

  test('the knot survives a turn', () => {
    const calm = { ...withTray(emptyBoard(), [13], { rotation: true }) };
    calm.tray = [{ code: 13, swapped: true }, null, null, null];
    expect(turnSlot(calm, 0).tray[0]).toEqual({ code: 14, swapped: true });
  });
});

describe('state handling', () => {
  test('placing never changes the state it was given, so a kept copy is an exact undo', () => {
    // Across a clear, a deal and a fit-promise swap at once.
    const board = emptyBoard().fill(1);
    for (let c = 0; c < 7; c++) board[8 * 7 + c] = c < 6 ? 1 : 0;
    board[0] = 0;
    board[8 * 7 + 6] = 0;
    for (let r = 0; r < 8; r++) board[r * 7 + 6] = 0;
    board[6] = 1;
    const core = withTray(board, [CODE.peg], { rotation: true, chain: 2, bestChain: 2 });
    const snapshot = structuredClone(core);
    const { core: after, info } = place(core, 0, 6, 8);
    expect(info.rows).toEqual([8]);
    expect(info.dealt).toBe(true);
    expect(core).toEqual(snapshot);
    expect(after.pile).not.toEqual(core.pile);
  });

  test('a swap is undone with everything else', () => {
    const board = checkerboard();
    let seed = 0;
    let done = false;
    while (!done && seed < 60) {
      seed += 1;
      const run = newRun({ seed, recipe: 'standard', rotation: false, limit: null });
      const core: CoreState = { ...run, board: packBoard(board), tray: [{ code: CODE.peg }, null, null, null] };
      const snapshot = structuredClone(core);
      const { core: after, info } = place(core, 0, 0, 0);
      if (!info.swapped) continue;
      done = true;
      expect(after.swaps).toBe(core.swaps + 1);
      expect(after.tray[0]).toEqual({ code: CODE.peg, swapped: true });
      expect(core).toEqual(snapshot);
    }
    expect(done).toBe(true);
  });

  test('a core survives JSON and the packed board round-trips', () => {
    let core = newRun({ seed: 4, recipe: 'choppy', rotation: true, limit: null });
    core = place(core, 0, 0, 0).core;
    const back: unknown = JSON.parse(JSON.stringify(core));
    expect(back).toEqual(core);
    expect(isCoreState(back)).toBe(true);
    expect(packBoard(unpackBoard(core.board))).toBe(core.board);
    expect(core.board.length).toBeLessThan(48);
    expect(cloneCore(core)).toEqual(core);
    expect(isCoreState({ seed: 1 })).toBe(false);
    expect(isCoreState(null)).toBe(false);
  });

  test('illegal placements are named', () => {
    const core = withTray(boardOf('#'), [CODE.crate]);
    expect(reason(() => place(core, 0, 0, 0))).toBe('no-fit');
    expect(reason(() => place(core, 2, 0, 0))).toBe('no-bundle');
    expect(cellsAt(CODE.crate, 1, 1)).toEqual([8, 9, 15, 16]);
  });
});
