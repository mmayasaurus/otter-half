import { describe, expect, it } from 'vitest';
import { animMs } from '@/kits/table-board-kit';
import { countsWith, GRIDS, isWave, marksOf, stepsFor, tokensOf, tonesOf, wouldTurn, type MarkInput } from './board';
import { counts, game, type RvEvent, type RvState } from './rules';

const start = game.setup({}, { seed: 'x', n: 0 }, { firstSeat: 0 });
const quiet: MarkInput = { view: start, me: 0, legal: game.legalMoves(start, 0), interactive: true, playing: null, proposed: null, ghost: null, hint: null, hints: true };
const kinds = (s: Partial<MarkInput>): string[] => marksOf({ ...quiet, ...s }).map((m) => `${m.kind}@${m.cell}`);

describe('marks', () => {
  it('shows dots only to whoever may move and wants them', () => {
    expect(kinds({})).toEqual(['legal@20', 'legal@29', 'legal@34', 'legal@43']);
    expect(kinds({ interactive: false })).toEqual([]);
    expect(kinds({ hints: false })).toEqual([]);
  });
  it('shows one ghost and no dots while I consider a spot', () => {
    expect(marksOf({ ...quiet, proposed: { cell: 43 }, hint: { cell: 20 }, ghost: { cell: 34 } })).toEqual([{ cell: 43, kind: 'ghost', side: 0, token: { kind: 'stone' } }]);
    expect(wouldTurn(start, 43, 0)).toEqual([35]);
    expect(wouldTurn({ ...start, phase: 'centre' }, 43, 0)).toEqual([]);
  });
  it('keeps the newest pebble and what it turned marked, until the next one moves', () => {
    const { state, events } = game.apply(start, { cell: 43 }, 0);
    expect(kinds({ view: state, interactive: false })).toEqual(['last-to@43', 'last-from@35']);
    expect(kinds({ view: state, playing: events })).toEqual([]);
  });
  it('draws a partner’s considered spot in their tone, unless a pebble is there by now', () => {
    expect(marksOf({ ...quiet, interactive: false, ghost: { cell: 34 } })).toEqual([{ cell: 34, kind: 'ghost', side: 1, token: { kind: 'stone' } }]);
    expect(kinds({ interactive: false, ghost: { cell: 27 } })).toEqual([]);
    expect(kinds({ interactive: false, hint: { cell: 34 } })).toEqual(['hint@34']);
  });
});

describe('playing a move', () => {
  it('keeps a pebble’s name when it turns, and the bar in step with it', () => {
    const { state, events } = game.apply(start, { cell: 43 }, 0);
    const ids = (s: RvState): string[] => tokensOf(s.cells).map((t) => t.id);
    expect(ids(state)).toEqual([...ids(start), 'c43']);
    expect(countsWith(counts(start.cells), events)).toEqual(counts(state.cells));
    expect(countsWith([3, 4], [{ t: 'pass', seat: 0, next: 1 }])).toEqual([3, 4]);
    expect(countsWith([0, 0], [{ t: 'set', seat: 1, cell: 27 }])).toEqual([0, 1]);
    expect(tonesOf(1)).toEqual(['light', 'dark']);
  });
  it('stays inside the shell’s time even for the longest turn into a corner', () => {
    // a1 with a full column, row and diagonal of light pebbles, closed at the far ends by dark ones
    const cells = start.cells.map((_, i) => (i === 56 ? 0 : i === 0 || i === 7 || i === 63 ? 1 : 2) as 0 | 1 | 2);
    const { events } = game.apply({ ...start, cells }, { cell: 56 }, 0);
    const placed = events[0] as Extract<RvEvent, { t: 'place' }>;
    expect(placed.lines).toHaveLength(3);
    expect(isWave(placed)).toBe(true);
    const steps = stepsFor(placed, 8);
    expect(steps.filter((s) => s.t === 'pulse')).toHaveLength(1);
    const before = tokensOf(cells);
    expect(animMs(before, steps.filter((s) => s.t !== 'pulse'), GRIDS[8], 1, false)).toBeLessThan(1000);
    // 700 ms for a pass on top still leaves room under 1500 + 2 × 350
    expect(animMs(before, steps, GRIDS[8], 1, false) + 700).toBeLessThan(2200);
  });
  it('only sets a pebble in an open centre', () => expect(stepsFor({ t: 'set', seat: 0, cell: 27 }, 8).map((s) => s.t)).toEqual(['place']));
});
