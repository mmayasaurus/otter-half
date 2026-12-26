// Small positions for the bench, the tests and the README (spec section 6).
import { at, pitBoard, squareGrid } from './geometry';
import { pointsBoard } from './riders/points';
import { applyAnim, rippleFlips } from './scene';
import type { BoardAnim, BoardProps, EdgeId, Geometry, Mark, MarkKind, Token, Tone } from './types';

export interface Fixture {
  id: string;
  title: string;
  geometry: Geometry;
  tokens: Token[];
  marks?: Mark[];
  anims?: BoardAnim[];
  piece?: BoardProps['piece'];
  tones?: [Tone, Tone];
}

const checkers = squareGrid(8, 8, { checkered: true });
const chessboard = squareGrid(8, 8, { checkered: true, coords: true });
const reversi = squareGrid(8, 8);
const lake = squareGrid(13, 13, { on: 'points', stars: [42, 45, 48, 81, 84, 87, 120, 123, 126] });
export const PITS = pitBoard(6);

const man = (id: string, side: 0 | 1, cell: number, more: Partial<Token> = {}): Token => ({ id, side, cell, ...more });

/** Cells of a rack numbered column by column from the bottom, as Four in a Row does it. */
export function rack(cols: number, rows: number): Geometry {
  const cells = Array.from({ length: cols * rows }, (_, id) => {
    const col = Math.floor(id / rows);
    const row = id % rows;
    return { id, x: col * 100 + 50, y: (rows - 1 - row) * 100 + 50, r: 42, shape: 'circle' as const, label: `${col + 1}-${row + 1}` };
  });
  return {
    kind: 'cells', width: cols * 100, height: rows * 100, cells,
    neighbours: (id) => cells.filter((c) => c.id !== id && Math.abs(c.x - (cells[id]?.x ?? -999)) <= 100 && Math.abs(c.y - (cells[id]?.y ?? -999)) <= 100).map((c) => c.id),
  };
}
const RACK = rack(7, 6);

const BACK = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'] as const;
/** The opening position with seat 0 as dark at the top; ids are the starting squares. */
export const CHESS_START: Token[] = BACK.flatMap((kind, col): Token[] => {
  const name = (row: number): string => chessboard.cells[row * 8 + col]?.label ?? '';
  return [
    { id: name(0), side: 0, cell: at(chessboard, 0, col), kind }, { id: name(1), side: 0, cell: at(chessboard, 1, col), kind: 'P' },
    { id: name(6), side: 1, cell: at(chessboard, 6, col), kind: 'P' }, { id: name(7), side: 1, cell: at(chessboard, 7, col), kind },
  ];
});

/** Checkers on one point, bar or tray, from the base up. */
export const pile = (cell: number, side: 0 | 1, n: number): Token[] => Array.from({ length: n }, (_, stack) => man(`${cell}-${stack}`, side, cell, { stack }));

const pits = (counts: number[]): Token[] => counts.map((count, i) => ({ id: `pit${i}`, cell: i, side: 'neutral', count }));

const SIX_WAYS = [at(reversi, 3, 4), at(reversi, 3, 5), at(reversi, 4, 3), at(reversi, 5, 3), at(reversi, 2, 3), at(reversi, 4, 4), at(reversi, 5, 5), at(reversi, 2, 4)];

const ALL_MARKS: MarkKind[] = ['last-from', 'last-to', 'selected', 'threat', 'forced', 'legal', 'capture', 'ghost', 'hint', 'win', 'hit', 'miss'];
const markBoard = squareGrid(6, 8, { checkered: true });
/** Every mark on an empty cell, on a dark piece and on a light one. */
const markCells = (kind: MarkKind, i: number): Mark[] => [0, 1, 2].map((k) => ({ cell: (Math.floor(i / 8) * 3 + k) * 8 + (i % 8), kind, side: (i % 2) as 0 | 1 }));

/** A scatter of stones that is the same everywhere: a full-period walk over the 169 points. */
export const STONES: Token[] = Array.from({ length: 100 }, (_, i) => man(`s${i}`, (i % 2) as 0 | 1, (i * 37 + 11) % 169));

export const FIXTURES: readonly Fixture[] = [
  {
    id: 'double-jump', title: 'Checkers: a double jump', geometry: checkers, piece: 'checker',
    tokens: [
      man('d2', 1, at(checkers, 6, 3)), man('a', 0, at(checkers, 5, 4)), man('b', 0, at(checkers, 3, 4)), man('c', 0, at(checkers, 1, 6), { crowned: true }),
      man('e', 1, at(checkers, 7, 0)), man('f', 1, at(checkers, 7, 6), { crowned: true }), man('h', 0, at(checkers, 0, 1)),
    ],
    marks: [{ cell: at(checkers, 6, 3), kind: 'last-from' }],
    anims: [
      { t: 'hop', token: 'd2', to: at(checkers, 4, 5) }, { t: 'remove', cell: at(checkers, 5, 4), with: true, delay: 120 },
      { t: 'hop', token: 'd2', to: at(checkers, 2, 3) }, { t: 'remove', cell: at(checkers, 3, 4), with: true, delay: 120 },
    ],
  },
  {
    id: 'chess-capture', title: 'Chess: the seahorse takes', geometry: chessboard,
    tokens: CHESS_START.map((t) => (t.id === 'c8' ? { ...t, cell: at(chessboard, 5, 5) } : t)),
    marks: [{ cell: at(chessboard, 0, 2), kind: 'last-from' }, { cell: at(chessboard, 5, 5), kind: 'last-to' }],
    anims: [{ t: 'move', token: 'g1', to: at(chessboard, 5, 5) }, { t: 'remove', cell: at(chessboard, 5, 5), token: 'c8', with: true, delay: 180 }],
  },
  {
    id: 'long-lap', title: 'Mancala: thirteen pebbles, all the way round', geometry: PITS,
    tokens: pits([3, 0, 13, 4, 1, 2, 7, 4, 0, 5, 3, 1, 4, 9]),
    anims: [{ t: 'sow', from: 2, path: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 1, 2] }, { t: 'scoop', from: [2, 10], to: 6 }],
  },
  {
    id: 'ripple', title: 'Reversi: flips in many directions', geometry: reversi,
    tokens: [
      ...SIX_WAYS.map((cell) => man(`r${cell}`, 1, cell)),
      ...[[3, 6], [6, 3], [1, 3], [6, 6], [1, 5], [7, 7]].map(([r, c]) => man(`k${r}${c}`, 0, at(reversi, r as number, c as number))),
    ],
    anims: [{ t: 'place', cell: at(reversi, 3, 3), side: 0 }, ...rippleFlips(reversi, at(reversi, 3, 3), SIX_WAYS, 0)],
  },
  {
    id: 'full-column', title: 'Four in a Row: the last disc and a line', geometry: RACK,
    tokens: [[18, 0], [19, 1], [20, 0], [21, 0], [22, 1], [12, 1], [13, 0], [24, 0], [25, 1], [30, 1], [31, 0], [36, 1], [14, 1], [26, 0], [32, 1]].map(([cell, side]) => man(`c${cell}`, side as 0 | 1, cell as number)),
    marks: [{ cell: 32, kind: 'last-to' }],
    anims: [{ t: 'drop', token: 'c23', to: 23, side: 0, sfx: { pitch: 1.2 } }, { t: 'line', cells: [21, 26, 31, 36], side: 0, delay: 190 }],
  },
  {
    id: 'promotion', title: 'A pawn grows up, a checker is crowned', geometry: chessboard, piece: 'checker',
    tokens: [
      man('p', 1, at(chessboard, 1, 6), { kind: 'P' }), man('k', 1, at(chessboard, 6, 1), { kind: 'K' }), man('x', 0, at(chessboard, 2, 3), { kind: 'K' }),
      man('m', 1, at(chessboard, 0, 1)), man('n', 0, at(chessboard, 7, 4)),
    ],
    anims: [
      { t: 'move', token: 'p', to: at(chessboard, 0, 6) }, { t: 'promote', cell: at(chessboard, 0, 6), kind: 'Q' },
      { t: 'promote', cell: at(chessboard, 0, 1) }, { t: 'promote', cell: at(chessboard, 7, 4), with: true },
    ],
  },
  {
    id: 'every-mark', title: 'Every mark: empty, on dark, on light', geometry: markBoard,
    tokens: ALL_MARKS.flatMap((_, i) => markCells('hint', i).slice(1).map((m, k) => man(`m${m.cell}`, k as 0 | 1, m.cell))),
    marks: ALL_MARKS.flatMap(markCells),
  },
  {
    id: 'both-tones', title: 'Both tones of every piece', geometry: squareGrid(4, 5, { checkered: true }),
    tokens: ([['disc'], ['stone'], ['checker'], ['checker', true], ['K'], ['Q'], ['B'], ['N'], ['R'], ['P']] as [string, boolean?][]).flatMap(([kind, crowned], i) => {
      const row = Math.floor(i / 5) * 2;
      return [man(`t${i}d`, 0, row * 5 + (i % 5), { kind, crowned }), man(`t${i}l`, 1, (row + 1) * 5 + (i % 5), { kind, crowned })];
    }),
  },
  {
    id: 'stones', title: 'A 13 by 13 board with a hundred stones', geometry: lake, tokens: STONES,
    marks: [{ cell: STONES[99]?.cell ?? 0, kind: 'last-to' }],
    anims: [{ t: 'place', cell: (100 * 37 + 11) % 169, side: 0 }],
  },
  {
    id: 'stack-hit', title: 'Points: onto a stack, a hit, and one goes home', geometry: pointsBoard(), piece: 'checker',
    tokens: [...pile(5, 0, 5), ...pile(12, 0, 7), ...pile(7, 0, 3), ...pile(3, 1, 1), ...pile(18, 1, 5), ...pile(11, 1, 5), ...pile(26, 0, 1)],
    anims: [
      { t: 'move', token: '12-6', to: 5 }, { t: 'move', token: '7-2', to: 3 }, { t: 'move', token: '3-0', to: 25, with: true, delay: 180 }, { t: 'move', token: '5-3', to: 26 },
    ],
  },
];

/** And one for lines: one line that closes two boxes. */
export const TWO_BOXES: { rows: number; cols: number; edges: Record<EdgeId, 0 | 1 | 'neutral'>; boxes: (0 | 1 | null)[]; line: EdgeId; closes: number[] } = {
  rows: 5, cols: 5,
  edges: {
    'h:1:1': 0, 'h:1:2': 1, 'h:2:1': 1, 'h:2:2': 0, 'v:1:1': 1, 'v:1:3': 0, 'h:0:4': 'neutral', 'h:0:3': 'neutral', 'v:0:5': 'neutral', 'v:4:0': 1, 'h:5:0': 0,
    'h:4:0': 1, 'v:4:1': 0, 'v:3:3': 0, 'h:3:3': 1,
  },
  boxes: Array.from({ length: 25 }, (_, i) => (i === 20 ? 1 : null)),
  line: 'v:1:2',
  closes: [6, 7],
};

export const finalOf = (f: Fixture): Token[] => (f.anims ?? []).reduce<Token[]>((scene, a) => applyAnim(scene, a), f.tokens);
