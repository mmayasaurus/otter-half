import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/match/rng';
import { applyMove, checkStructure, newGame, visibleRacks } from '@/kits/word-tiles-kit';
import type { Move, TileState } from '@/kits/word-tiles-kit';
import { draftMove, draftReducer, emptyDraft, nextFree, readDraft, shownRack, syncDraft, tileAt, wantsLetter } from './draft';
import type { Draft, DraftAction, DraftCtx } from './draft';
import { position } from './fixtures';

const RACK = ['t', 'i', 'd', 'e', '?', 't', 's'];
const empty = position({}).board;
const ctx = (over: Partial<DraftCtx> = {}): DraftCtx => ({ rack: RACK, board: empty, canPlace: true, ...over });
const run = (actions: DraftAction[], c = ctx(), from = emptyDraft(RACK.length, 0)): Draft => actions.reduce((d, a) => draftReducer(d, a, c), from);
const cells = (d: Draft) => d.tiles.map((t) => `${t.letter}${t.cell}`).join(' ');

describe('taps', () => {
  it('lifts, puts down again, or lifts another', () => {
    expect(run([{ type: 'tapRack', index: 2 }]).picked).toBe(2);
    expect(run([{ type: 'tapRack', index: 2 }, { type: 'tapRack', index: 2 }]).picked).toBeNull();
    expect(run([{ type: 'tapRack', index: 2 }, { type: 'tapRack', index: 3 }]).picked).toBe(3);
  });

  it('places the lifted tile on an empty cell and lets go of it', () => {
    const d = run([{ type: 'tapRack', index: 0 }, { type: 'tapCell', cell: 60 }]);
    expect(d.tiles).toEqual([{ cell: 60, rackIndex: 0, letter: 't', blank: false }]);
    expect(d.picked).toBeNull();
    expect(shownRack(d)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('turns the cursor across, down and off', () => {
    const tap: DraftAction = { type: 'tapCell', cell: 60 };
    expect(run([tap]).cursor).toEqual({ cell: 60, dir: 'across' });
    expect(run([tap, tap]).cursor).toEqual({ cell: 60, dir: 'down' });
    expect(run([tap, tap, tap]).cursor).toBeNull();
    expect(run([tap, { type: 'tapCell', cell: 61 }]).cursor).toEqual({ cell: 61, dir: 'across' });
  });

  it('types along the cursor over what already lies there', () => {
    const board = position({ 5: '......n....' }).board;
    const d = run([{ type: 'tapCell', cell: 60 }, { type: 'tapRack', index: 0 }, { type: 'tapRack', index: 1 }], ctx({ board }));
    expect(cells(d)).toBe('t60 i62');
    expect(d.cursor).toEqual({ cell: 63, dir: 'across' });
  });

  it('drops the cursor at the edge, in both directions', () => {
    expect(run([{ type: 'tapCell', cell: 65 }, { type: 'tapRack', index: 0 }]).cursor).toBeNull();
    const down: DraftAction = { type: 'tapCell', cell: 115 };
    expect(run([down, down, { type: 'tapRack', index: 0 }]).cursor).toBeNull();
    expect(nextFree(emptyDraft(7, 0), ctx(), 10, 'across')).toBeNull();
    expect(nextFree(emptyDraft(7, 0), ctx(), 10, 'down')).toBe(21);
  });

  it('returns a tapped tile to the end of the row', () => {
    const d = run([{ type: 'tapRack', index: 0 }, { type: 'tapCell', cell: 60 }, { type: 'tapCell', cell: 60 }]);
    expect(d.tiles).toEqual([]);
    expect(shownRack(d)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('ignores cells that are taken, and everything but tidying up when it is not my turn', () => {
    const board = position({ 5: '.....x.....' }).board;
    const lifted: DraftAction[] = [{ type: 'tapRack', index: 0 }, { type: 'tapCell', cell: 60 }];
    expect(run(lifted, ctx({ board })).tiles).toEqual([]);
    const idle = run([...lifted, { type: 'dropCell', index: 1, cell: 4 }], ctx({ canPlace: false }));
    expect(idle).toEqual(emptyDraft(7, 0));
    expect(run([{ type: 'dropRack', index: 0, slot: 2 }], ctx({ canPlace: false })).order).toEqual([1, 2, 0, 3, 4, 5, 6]);
  });
});

describe('blanks', () => {
  it('asks for a letter first and does nothing without one', () => {
    const lifted = run([{ type: 'tapRack', index: 4 }]);
    const tap: DraftAction = { type: 'tapCell', cell: 60 };
    expect(wantsLetter(lifted, ctx(), tap)).toBe(true);
    expect(draftReducer(lifted, tap, ctx())).toBe(lifted);
    expect(draftReducer(lifted, { ...tap, letter: 'u' }, ctx()).tiles).toEqual([{ cell: 60, rackIndex: 4, letter: 'u', blank: true }]);
  });

  it('asks when typed at the cursor or dropped, but not when moved', () => {
    const typing = run([{ type: 'tapCell', cell: 60 }]);
    expect(wantsLetter(typing, ctx(), { type: 'tapRack', index: 4 })).toBe(true);
    expect(wantsLetter(typing, ctx(), { type: 'tapRack', index: 0 })).toBe(false);
    const drop: DraftAction = { type: 'dropCell', index: 4, cell: 61 };
    expect(wantsLetter(emptyDraft(7, 0), ctx(), drop)).toBe(true);
    const placed = run([{ ...drop, letter: 'u' }]);
    expect(wantsLetter(placed, ctx(), { ...drop, cell: 70 })).toBe(false);
    expect(draftReducer(placed, { ...drop, cell: 70 }, ctx()).tiles).toEqual([{ cell: 70, rackIndex: 4, letter: 'u', blank: true }]);
  });
});

describe('drag', () => {
  it('moves a tile between cells, back to the rack and within the row', () => {
    const placed = run([{ type: 'dropCell', index: 0, cell: 60 }]);
    expect(cells(run([{ type: 'dropCell', index: 0, cell: 71 }], ctx(), placed))).toBe('t71');
    const back = run([{ type: 'dropRack', index: 0, slot: 2 }], ctx(), placed);
    expect(back.tiles).toEqual([]);
    expect(shownRack(back)).toEqual([1, 2, 0, 3, 4, 5, 6]);
    expect(shownRack(run([{ type: 'dropRack', index: 6, slot: 0 }]))).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });
});

describe('recall, shuffle, load', () => {
  it('recalls everything', () => {
    const d = run([{ type: 'dropCell', index: 0, cell: 60 }, { type: 'tapCell', cell: 3 }, { type: 'recall' }]);
    expect(d).toEqual(emptyDraft(7, 0));
  });

  it('shuffles into a different row with the same tiles', () => {
    for (let i = 0; i < 40; i++) {
      const rng = createRng(`shuffle-${i}`);
      const before = run([{ type: 'dropCell', index: 2, cell: 60 }]);
      const after = draftReducer(before, { type: 'shuffle', rnd: () => rng.next() }, ctx());
      const read = (d: Draft) => shownRack(d).map((n) => RACK[n]).join('');
      expect([...shownRack(after)].sort()).toEqual([...shownRack(before)].sort());
      expect(read(after)).not.toBe(read(before));
      expect(after.tiles).toEqual(before.tiles);
    }
  });

  it('leaves a row of equal letters alone', () => {
    const d = emptyDraft(3, 0);
    expect(draftReducer(d, { type: 'shuffle', rnd: () => 0.3 }, ctx({ rack: ['e', 'e', 'e'] }))).toBe(d);
  });

  it('lays out a whole move, blank included', () => {
    const move: Move = { kind: 'place', tiles: [{ cell: 60, letter: 't' }, { cell: 61, letter: 't' }, { cell: 62, letter: 'q', blank: true }] };
    expect(draftMove(run([{ type: 'load', move }]))).toEqual(move);
  });
});

describe('any sequence of actions', () => {
  it('keeps the invariants', () => {
    const board = position({ 4: '..tide.....', 5: '..o........' }).board;
    const c = ctx({ board });
    for (let seed = 0; seed < 60; seed++) {
      const rng = createRng(`any-${seed}`);
      let d = emptyDraft(RACK.length, 0);
      for (let i = 0; i < 60; i++) {
        const index = rng.int(0, 7);
        const cell = rng.int(-2, 122);
        const letter = rng.int(0, 1) === 1 ? 'q' : undefined;
        const actions: DraftAction[] = [
          { type: 'tapRack', index, letter }, { type: 'tapCell', cell, letter }, { type: 'dropCell', index, cell, letter },
          { type: 'dropRack', index, slot: rng.int(-1, 9) }, { type: 'shuffle', rnd: () => rng.next() },
          ...(rng.int(0, 9) === 0 ? [{ type: 'recall' } as const] : []),
        ];
        d = draftReducer(d, rng.pick(actions), c);
        const fine = new Set(d.tiles.map((t) => t.cell)).size === d.tiles.length
          && new Set(d.tiles.map((t) => t.rackIndex)).size === d.tiles.length
          && [...d.order].sort().join('') === '0123456'
          && d.tiles.every((t) => board[t.cell] === null && t.blank === (RACK[t.rackIndex] === '?') && (t.blank || t.letter === RACK[t.rackIndex]))
          && !d.tiles.some((t) => t.rackIndex === d.picked);
        if (!fine) expect.fail(`broken after step ${i} of seed ${seed}: ${JSON.stringify(d)}`);
      }
    }
  }, 30_000);
});

describe('keeping up with the game', () => {
  const play = (s: TileState, move: Move): TileState => {
    const check = checkStructure(s, move);
    if (!check.ok) throw new Error(check.reason);
    return applyMove(s, check.scored);
  };
  const start = newGame(77, 'versus');
  const mine = visibleRacks(start, 1).mine;

  it('keeps tiles that still fit when the partner moves and recalls them when it is not my turn', () => {
    const c: DraftCtx = { rack: mine, board: start.board, canPlace: true };
    const draft = [60, 30].reduce((d, cell, i) => draftReducer(d, { type: 'dropCell', index: i, cell, letter: 'e' }, c), emptyDraft(7, 0));
    const first = visibleRacks(start, 0).mine;
    const after = play(start, { kind: 'place', tiles: [0, 1].map((i) => ({ cell: 60 + i, letter: first[i] === '?' ? 'e' : first[i]!, ...(first[i] === '?' ? { blank: true } : {}) })) });
    const synced = syncDraft(draft, after, 1, true);
    expect(synced.atMove).toBe(1);
    expect(synced.tiles.map((t) => t.cell)).toEqual([30]);
    expect(tileAt(synced, 30)?.rackIndex).toBe(1);
    expect(syncDraft(draft, after, 1, false).tiles).toEqual([]);
  });

  it('carries my row over my own move: what stayed keeps its place, new tiles come last', () => {
    const rack = visibleRacks(start, 0).mine;
    const arranged = { ...emptyDraft(7, 0), order: [6, 5, 4, 3, 2, 1, 0] };
    const after = play(start, { kind: 'swap', letters: [rack[2]!] });
    const synced = syncDraft(arranged, after, 0, false);
    const now = visibleRacks(after, 0).mine;
    const spent = rack.indexOf(rack[2]!);
    expect(synced.order.slice(0, 6).map((i) => now[i])).toEqual([6, 5, 4, 3, 2, 1, 0].filter((i) => i !== spent).map((i) => rack[i]));
    expect(synced.order[6]).toBe(6);
  });

  it('survives a round trip through the device and shrugs at rubbish', () => {
    const c: DraftCtx = { rack: mine, board: start.board, canPlace: true };
    const draft = draftReducer(emptyDraft(7, 0), { type: 'dropCell', index: 3, cell: 60, letter: 'a' }, c);
    const back = readDraft(JSON.parse(JSON.stringify(draft)));
    expect(back).toEqual(draft);
    expect(syncDraft(back!, start, 1, true)).toEqual(draft);
    for (const bad of [null, undefined, 3, 'x', {}, { atMove: 0 }, { atMove: 0, order: [], tiles: null }]) expect(readDraft(bad)).toBeNull();
    const odd = syncDraft({ ...draft, atMove: 9, order: [1, 1, 2] }, start, 1, true);
    expect(odd.order).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
