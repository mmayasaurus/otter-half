import { expect, it } from 'vitest';
import { boxLabel, cellLabel, describeTokens, edgeLabel, rowLabel, toneNames, withSuffixes } from './copy';
import { pitBoard, squareGrid } from './geometry';
import type { Cell, MarkKind, Token, Tone } from './types';

const g = squareGrid(8, 8);
const TONES: [Tone, Tone] = ['dark', 'light'];
const say = (cell: Cell | undefined, tokens: Token[], marks: MarkKind[] = [], kind = 'disc'): string => cellLabel(cell as Cell, describeTokens(tokens, TONES, kind), marks);

it('reads a square as in the spec', () => {
  expect(say(g.cells[36], [{ id: 'n', cell: 36, side: 0, kind: 'N' }], ['last-to'])).toBe('e4: dark knight, last move');
  expect(say(g.cells[18], [], ['legal'])).toBe('c6: empty, you can go here');
  expect(say(g.cells[45], [{ id: 'b', cell: 45, side: 1, kind: 'B' }], ['capture'])).toBe('f3: light bishop, you can capture here');
});

it('counts pebbles', () => {
  const pits = pitBoard(6);
  const pit = (cell: number, count?: number): Token[] => [{ id: 'p', cell, side: 'neutral', count }];
  expect(say(pits.cells[2], pit(2, 5), [], 'pebbles')).toBe('house 3: 5 pebbles');
  expect(say(pits.cells[6], pit(6, 1), [], 'pebbles')).toBe('store: 1 pebble');
  expect(say(pits.cells[6], pit(6), [], 'pebbles')).toBe('store: 0 pebbles');
});

it('reads crowns, stacks, neutral pieces and kinds it does not know', () => {
  expect(describeTokens([{ id: 'c', cell: 0, side: 1, kind: 'checker', crowned: true }], TONES, 'disc')).toBe('light crowned checker');
  expect(describeTokens([0, 1, 2].map((i): Token => ({ id: `${i}`, cell: 0, side: 0, kind: 'checker', stack: i })), TONES, 'disc')).toBe('3 dark checkers');
  expect(describeTokens([{ id: 'c', cell: 0, side: 'neutral', kind: 'buoy' }], TONES, 'disc')).toBe('buoy');
  expect(describeTokens([{ id: 'c', cell: 0, side: 0 }], ['light', 'dark'], 'stone')).toBe('light stone');
});

it('adds marks to a description from the View', () => {
  expect(withSuffixes('Column 3', ['hint', 'selected', 'last-to'])).toBe('Column 3, last move, suggested');
});

it('reads edges and boxes', () => {
  const names: [string, string] = ['Sam', 'Robin'];
  expect(edgeLabel(5, 5, 'h:1:2', undefined, names)).toBe('above row 2, box 3: open');
  expect(edgeLabel(5, 5, 'v:0:3', 0, names)).toBe('left of row 1, box 4: drawn by Sam');
  expect(edgeLabel(5, 5, 'v:0:3', 0, names, { last: true })).toBe('left of row 1, box 4: drawn by Sam, last move');
  expect(edgeLabel(5, 5, 'h:0:0', 'neutral', names)).toBe('above row 1, box 1: part of the border');
  expect(boxLabel(5, 7, 1, names)).toBe("Box row 2, column 3: Robin's");
  expect(toneNames(TONES)).toEqual(['the dark side', 'the light side']);
});

it('reads a row of captured pieces', () => {
  expect(rowLabel('Captured by Sam', [{ kind: 'P', side: 1, count: 2 }, { kind: 'R', side: 1, count: 1 }, { kind: 'Q', side: 1, count: 0 }], TONES)).toBe('Captured by Sam: 2 light pawns, 1 light rook');
  expect(rowLabel('Captured by Sam', [], TONES)).toBe('Captured by Sam: none yet');
});
