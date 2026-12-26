// Drawing levels and test positions as text (spec 5.2).
import { packCells } from '../deps';
import { decodeCells, encodeCells, glassByte, HOLE, ANCHOR, MOONSTONE, WAVE_H, WAVE_V, WHIRL } from '../board';
import { SG_CELLS, SG_COLS, SG_ROWS } from '../constants';
import type { LevelDef, SgState } from '../types';

export const PRESET_TANGLE = 0x10;
export const PRESET_ANCHOR = 0x20;

/** `mask` and `presets` fields for a set of holes and preset codes. */
export function encodeLayout(holes: ArrayLike<number>, codes: ArrayLike<number>): Pick<LevelDef, 'mask' | 'presets'> {
  const mask = Array.from(holes).some((h) => h) ? packCells(holes, 1) : '';
  return Array.from(codes).some((c) => c) ? { mask, presets: packCells(codes, 6) } : { mask };
}

const LEVEL_CODES: Record<string, number> = {
  '.': 0, s: 1, S: 2, 1: 1 << 2, 2: 2 << 2, 3: 3 << 2, k: PRESET_TANGLE, A: PRESET_ANCHOR, x: 1 | (1 << 2),
};

/** 8 strings of 7: `.` open, `#` hole, `s`/`S` sand, `1`-`3` barnacle, `k` tangle, `A` anchor, `x` barnacle on sand. */
export function parseLevelArt(rows: readonly string[], rest: Omit<LevelDef, 'mask' | 'presets'>): LevelDef {
  if (rows.length !== SG_ROWS) throw new Error(`Level art needs ${SG_ROWS} rows, got ${rows.length}`);
  const holes = new Uint8Array(SG_CELLS);
  const codes = new Uint8Array(SG_CELLS);
  rows.forEach((text, row) => {
    if (text.length !== SG_COLS) throw new Error(`Level art row ${row} needs ${SG_COLS} characters: "${text}"`);
    for (let col = 0; col < SG_COLS; col++) {
      const ch = text[col];
      const i = row * SG_COLS + col;
      if (ch === '#') holes[i] = 1;
      else if (LEVEL_CODES[ch] === undefined) throw new Error(`Unknown level art character "${ch}"`);
      else codes[i] = LEVEL_CODES[ch];
    }
  });
  return { ...rest, ...encodeLayout(holes, codes) };
}

const MARKS: Record<string, number> = { '.': 0, '-': WAVE_H, '|': WAVE_V, '@': WHIRL };

/**
 * A state exactly as drawn, for tests: 8 rows of 7 two-character cells separated by spaces. First character
 * `a`-`f` glass, `M` Moonstone, `A` anchor, `1`-`3` barnacle, `#` hole; second `.` plain, `-` / `|` Wave,
 * `@` Whirlpool, `k` tangled. The level's holes are the ones drawn. `floor` lays sand with the level-art characters `s` and `S`.
 */
export function stateFromArt(rows: readonly string[], opts: {
  level?: Partial<LevelDef>; floor?: readonly string[]; movesLeft?: number; rng?: number } = {}): SgState {
  if (rows.length !== SG_ROWS) throw new Error(`Test art needs ${SG_ROWS} rows, got ${rows.length}`);
  const b = new Uint8Array(SG_CELLS);
  rows.forEach((text, row) => {
    const cells = text.trim().split(/\s+/);
    if (cells.length !== SG_COLS) throw new Error(`Test art row ${row} needs ${SG_COLS} cells: "${text}"`);
    cells.forEach((cell, col) => {
      const i = row * SG_COLS + col;
      const [head, mark = '.'] = cell;
      const glass = 'abcdef'.indexOf(head);
      if (glass >= 0) {
        if (mark !== 'k' && MARKS[mark] === undefined) throw new Error(`Unknown test art mark "${cell}"`);
        b[i] = mark === 'k' ? glassByte(glass, 0, true) : glassByte(glass, MARKS[mark]);
      } else if (head === 'M') b[i] = MOONSTONE;
      else if (head === 'A') b[i] = ANCHOR;
      else if (head === '#') b[i] = HOLE;
      else if (head === '1' || head === '2' || head === '3') b[i] = Number(head) << 3;
      else throw new Error(`Unknown test art cell "${cell}"`);
      const sand = opts.floor?.[row]?.[col];
      if (head !== '#' && (sand === 's' || sand === 'S')) b[i] |= (sand === 's' ? 1 : 2) << 6;
    });
  });
  const level: LevelDef = {
    id: 'test', index: 0, glasses: 6, moves: 20, objectives: [], stars: [0, 0, 0], band: 'calm', ...opts.level,
    mask: b.includes(HOLE) ? packCells(b.map((c) => (c === HOLE ? 1 : 0)), 1) : '',
  };
  return {
    level, cells: decodeCells(b), movesLeft: opts.movesLeft ?? level.moves, movesMade: 0, score: 0,
    progress: level.objectives.map(() => 0), currentIn: level.current?.every ?? 0, rng: (opts.rng ?? 1) >>> 0, status: 'playing',
  };
}

/** The cells of a state in test art, for readable assertions and failure messages. */
export function artOf(state: Pick<SgState, 'cells'>): string[] {
  const b = encodeCells(state.cells);
  const rows: string[] = [];
  for (let row = 0; row < SG_ROWS; row++) {
    const cells: string[] = [];
    for (let col = 0; col < SG_COLS; col++) {
      const c = b[row * SG_COLS + col] & 0x3f;
      const kind = c & 7;
      if (c === HOLE) cells.push('#.');
      else if (kind === 0) cells.push(c ? `${c >> 3}.` : '..');
      else if (kind === 7) cells.push(c === MOONSTONE ? 'M.' : 'A.');
      else cells.push('abcdef'[kind - 1] + (c & 0x20 ? 'k' : ['.', '-', '|', '@'][(c >> 3) & 3]));
    }
    rows.push(cells.join(' '));
  }
  return rows;
}
