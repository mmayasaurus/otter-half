import { describe, expect, it } from 'vitest';
import { FIXTURES, finalOf } from './fixtures';
import { pitBoard, squareGrid } from './geometry';
import { animMs, applyAnim, planTimeline, rippleFlips, sameTokens } from './scene';
import type { BoardAnim, Token } from './types';

const g = squareGrid(8, 8);
const pits = pitBoard(6);
const base: Token[] = [{ id: 'a', cell: 0, side: 0 }, { id: 'b', cell: 5, side: 1 }, { id: 'c', cell: 9, side: 'neutral' }];
const pit = (cell: number, count: number): Token => ({ id: `pit${cell}`, cell, side: 'neutral', count });
const run = (tokens: Token[], ...a: BoardAnim[]): Token[] => a.reduce<Token[]>((s, x) => applyAnim(s, x), tokens);

describe('applyAnim', () => {
  it('place appends a piece', () => {
    expect(run(base, { t: 'place', cell: 20, side: 1, kind: 'Q' })[3]).toEqual({ id: 'tb-new-20', cell: 20, side: 1, kind: 'Q' });
    expect(run(base, { t: 'place', cell: 20, token: 'z', side: 0 })[3]).toEqual({ id: 'z', cell: 20, side: 0 });
    expect(run(base, { t: 'place', cell: 20 })).toEqual(base);
  });
  it('remove deletes by id, or the first piece on the cell', () => {
    expect(run(base, { t: 'remove', cell: 5 }).map((t) => t.id)).toEqual(['a', 'c']);
    expect(run([...base, { id: 'd', cell: 5, side: 0 }], { t: 'remove', cell: 5, token: 'd' }).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(run(base, { t: 'remove', cell: 60 })).toEqual(base);
  });
  it('flip turns a piece over', () => {
    expect(run(base, { t: 'flip', cell: 0 })[0]?.side).toBe(1);
    expect(run(base, { t: 'flip', cell: 0, side: 0 })[0]?.side).toBe(0);
    expect(run(base, { t: 'flip', cell: 9 })[2]?.side).toBe('neutral');
  });
  it('promote changes the kind, or crowns', () => {
    expect(run(base, { t: 'promote', cell: 0, kind: 'Q' })[0]).toMatchObject({ kind: 'Q' });
    expect(run(base, { t: 'promote', cell: 0 })[0]).toMatchObject({ crowned: true });
  });
  it('move and hop put the piece last', () => {
    for (const t of ['move', 'hop'] as const) expect(run(base, { t, token: 'a', to: 30 })).toEqual([base[1], base[2], { id: 'a', cell: 30, side: 0 }]);
    expect(run(base, { t: 'move', token: 'nobody', to: 30 })).toEqual(base);
  });
  it('drop moves a piece, or brings a new one', () => {
    expect(run(base, { t: 'drop', token: 'a', to: 30 })[2]).toMatchObject({ id: 'a', cell: 30 });
    expect(run(base, { t: 'drop', token: 'new', to: 30, side: 1 })[3]).toEqual({ id: 'new', cell: 30, side: 1 });
    expect(run(base, { t: 'drop', token: 'new', to: 30 })).toEqual(base);
  });
  it('a piece that joins a stack goes on top of it', () => {
    const pile: Token[] = [0, 1, 2].map((stack) => ({ id: `p${stack}`, cell: 7, side: 0, stack }));
    const top = (...steps: BoardAnim[]): number | undefined => run([...pile, { id: 'x', cell: 1, side: 0, stack: 0 }, { id: 'y', cell: 2, side: 0 }], ...steps).at(-1)?.stack;
    for (const t of ['move', 'hop', 'drop'] as const) expect(top({ t, token: 'x', to: 7 })).toBe(3);
    expect(top({ t: 'move', token: 'p2', to: 8 })).toBe(0);
    expect(top({ t: 'move', token: 'y', to: 7 })).toBe(3);
    expect(top({ t: 'move', token: 'y', to: 8 })).toBeUndefined();
    expect(top({ t: 'place', cell: 7, side: 0 })).toBe(3);
    expect(top({ t: 'remove', cell: 7, token: 'p2' }, { t: 'move', token: 'x', to: 7 })).toBe(2);
  });
  it('sow spreads seeds and may pass its own house', () => {
    const lap: BoardAnim = { t: 'sow', from: 2, path: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1, 2] };
    const after = run([pit(2, 13), pit(3, 1)], lap);
    expect(after.find((t) => t.cell === 2)?.count).toBe(1);
    expect(after.find((t) => t.cell === 3)?.count).toBe(2);
    expect(after.find((t) => t.cell === 13)).toEqual(pit(13, 1));
    expect(after.reduce((n, t) => n + (t.count ?? 0), 0)).toBe(14);
  });
  it('scoop gathers several pits into one', () => {
    expect(run([pit(1, 4), pit(2, 3), pit(6, 10)], { t: 'scoop', from: [1, 2], to: 6 })).toEqual([pit(1, 0), pit(2, 0), pit(6, 17)]);
    expect(run([pit(1, 4)], { t: 'scoop', from: [1], to: 6 })).toEqual([pit(1, 0), pit(6, 4)]);
  });
  it('pulse and line change nothing', () => {
    expect(run(base, { t: 'pulse', cell: 0 }, { t: 'line', cells: [0, 5, 9], side: 0 })).toEqual(base);
  });
  it('never changes its input', () => {
    const frozen = Object.freeze(base.map((t) => Object.freeze({ ...t })));
    for (const f of FIXTURES) f.anims?.forEach((a) => applyAnim(frozen, a));
    expect(frozen).toEqual(base);
  });
  it('a capture means the piece that was there, with or without its id', () => {
    const tokens: Token[] = [{ id: 'n', cell: 1, side: 1, kind: 'N' }, { id: 'p', cell: 18, side: 0, kind: 'P' }];
    for (const token of [undefined, 'p']) {
      expect(run(tokens, { t: 'move', token: 'n', to: 18 }, { t: 'remove', cell: 18, token, with: true })).toEqual([{ id: 'n', cell: 18, side: 1, kind: 'N' }]);
    }
  });
});

describe('planTimeline', () => {
  it('starts groups after the latest end, and companions with their group', () => {
    const a: BoardAnim[] = [
      { t: 'place', cell: 1, side: 0, delay: 10 }, { t: 'flip', cell: 0, with: true, delay: 100 }, { t: 'remove', cell: 5 }, { t: 'pulse', cell: 0, with: true },
    ];
    expect(planTimeline(base, a, g)).toEqual([{ start: 10, end: 210 }, { start: 110, end: 370 }, { start: 430, end: 630 }, { start: 430, end: 850 }]);
    expect(planTimeline(base, a, g, 0)[2]).toEqual({ start: 370, end: 570 });
  });
  it('a first step marked "with" still starts the first group', () => {
    expect(planTimeline(base, [{ t: 'flip', cell: 0, with: true, delay: 50 }, { t: 'flip', cell: 5, with: true, delay: 60 }], g)).toEqual([{ start: 50, end: 310 }, { start: 110, end: 370 }]);
  });
  it.each<[string, BoardAnim, number]>([
    ['place', { t: 'place', cell: 1, side: 0 }, 200],
    ['a short move', { t: 'move', token: 'a', to: 1 }, 210],
    ['a longer move', { t: 'move', token: 'a', to: 3 }, 270],
    ['the longest move', { t: 'move', token: 'a', to: 63 }, 350],
    ['one hop', { t: 'hop', token: 'a', to: 18 }, 240],
    ['three hops', { t: 'hop', token: 'a', via: [18, 36], to: 54 }, 720],
    ['a drop to the first row', { t: 'drop', token: 'n', to: 1, side: 0 }, 90 + 55 + 150],
    ['a drop to the fifth row', { t: 'drop', token: 'n', to: 33, side: 0 }, 90 + 275 + 150],
    ['a drop to the last row', { t: 'drop', token: 'n', to: 57, side: 0 }, 420 + 150],
    ['flip', { t: 'flip', cell: 0 }, 260],
    ['remove', { t: 'remove', cell: 0 }, 200],
    ['promote', { t: 'promote', cell: 0 }, 320],
    ['pulse', { t: 'pulse', cell: 0 }, 420],
    ['a line of four', { t: 'line', cells: [0, 1, 2, 3], side: 1 }, 540],
    ['a step that cannot be played', { t: 'remove', cell: 40 }, 0],
  ])('%s takes the time in the table', (_, a, ms) => {
    expect(planTimeline(base, [a], g)[0]?.end).toBeCloseTo(ms);
  });
  it('sowing slows for few seeds and never drags', () => {
    const sow = (n: number): number => planTimeline([pit(0, n)], [{ t: 'sow', from: 0, path: Array.from({ length: n }, (_, i) => (i + 1) % 14) }], pits)[0]?.end ?? 0;
    expect(sow(4)).toBeCloseTo(160 + 440);
    expect(sow(13)).toBeCloseTo(1310);
    expect(sow(20)).toBeCloseTo(1310);
  });
});

describe('animMs', () => {
  const a: BoardAnim[] = [{ t: 'flip', cell: 0 }, { t: 'flip', cell: 5, with: true, delay: 40 }, { t: 'place', cell: 1, side: 0 }];
  it('divides by speed', () => {
    expect(animMs(base, a, g, 1, false)).toBe(300 + 60 + 200);
    expect(animMs(base, a, g, 2, false)).toBe(280);
    expect(animMs(base, a, g, 0.5, false)).toBe(1120);
    expect(animMs(base, a, g, 'off', false)).toBe(0);
    expect(animMs(base, [], g, 1, false)).toBe(0);
  });
  it('counts one cross-fade per group with reduced motion', () => {
    expect(animMs(base, a, g, 1, true)).toBe(150 + 60 + 150);
    expect(animMs(base, a, g, 2, true)).toBe(180);
  });
});

it('rippleFlips spreads outward, equal distances together', () => {
  const out = rippleFlips(g, 27, [31, 28, 26, 36, 29], 1);
  expect(out.map((a) => ('cell' in a ? a.cell : -1))).toEqual([26, 28, 36, 29, 31]);
  expect(out.map((a) => a.delay)).toEqual([60, 60, 105, 150, 195]);
  expect(out.every((a) => a.with === true && a.t === 'flip' && a.side === 1)).toBe(true);
});

it('compares pieces by content', () => {
  expect(sameTokens(base, base.map((t) => ({ ...t, crowned: false })))).toBe(true);
  expect(sameTokens(base, base.slice(1))).toBe(false);
  expect(sameTokens([pit(1, 3)], [pit(1, 4)])).toBe(false);
});

it('every fixture plays without a skipped step', () => {
  for (const f of FIXTURES) {
    if (!f.anims) continue;
    for (const { start, end } of planTimeline(f.tokens, f.anims, f.geometry)) expect(end).toBeGreaterThan(start);
    expect(sameTokens(finalOf(f), f.tokens)).toBe(false);
  }
});
