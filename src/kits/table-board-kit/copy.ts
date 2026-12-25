// Everything the kit says out loud (spec section 6). Plain and warm; no live region, so nothing is read twice.
import type { Seat } from '@/kits/table-core-kit';
import { edgeName } from './edges';
import { countOf } from './scene';
import type { Cell, EdgeId, MarkKind, Token, Tone } from './types';

const PIECE_WORDS: Record<string, string> = {
  disc: 'disc', stone: 'stone', checker: 'checker', P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king',
};

/** 'knight', 'crowned checker'; an unknown kind is read as it is written. */
export function pieceWord(kind: string, crowned = false): string {
  const word = PIECE_WORDS[kind] ?? kind;
  return crowned ? `crowned ${word}` : word;
}

export const plural = (n: number, word: string): string => (n === 1 ? `1 ${word}` : `${n} ${word}s`);

/** Read after the piece, in the order of the mark table. */
const SUFFIX: Partial<Record<MarkKind, string>> = {
  'last-to': 'last move',
  threat: 'in danger',
  forced: 'has to move',
  legal: 'you can go here',
  capture: 'you can capture here',
  ghost: 'lined up',
  hint: 'suggested',
  win: 'winning line',
  hit: 'hit',
  miss: 'miss',
};
const SUFFIX_ORDER = Object.keys(SUFFIX) as MarkKind[];

export const markSuffixes = (marks: readonly MarkKind[]): string[] =>
  SUFFIX_ORDER.filter((k) => marks.includes(k)).map((k) => SUFFIX[k] as string);

/** 'dark knight', '3 light checkers', '5 pebbles', 'empty'. */
export function describeTokens(tokens: readonly Token[], tones: readonly [Tone, Tone], defaultKind: string): string {
  const top = tokens[tokens.length - 1];
  if (!top) return 'empty';
  const kind = top.kind ?? defaultKind;
  if (kind === 'pebbles') return plural(countOf(top), 'pebble');
  const word = pieceWord(kind, top.crowned);
  const name = top.side === 'neutral' ? word : `${tones[top.side]} ${word}`;
  const n = top.count !== undefined && tokens.length === 1 ? countOf(top) : tokens.length;
  return n > 1 && tokens.every((t) => t.side === top.side) ? plural(n, name) : name;
}

/** 'e4: dark knight, last move' */
export const cellLabel = (cell: Cell, what: string, marks: readonly MarkKind[]): string =>
  [`${cell.label}: ${what}`, ...markSuffixes(marks)].join(', ');

/** A View's own description with the mark suffixes added. */
export const withSuffixes = (text: string, marks: readonly MarkKind[]): string => [text, ...markSuffixes(marks)].join(', ');

const possessive = (name: string): string => `${name}'s`;

/** 'above row 2, box 3: open' · 'left of row 1, box 4: drawn by Sam' */
export function edgeLabel(rows: number, cols: number, id: EdgeId, owner: Seat | 'neutral' | undefined, names: readonly [string, string], o: { last?: boolean; ghost?: boolean } = {}): string {
  const state = owner === undefined ? 'open' : owner === 'neutral' ? 'part of the border' : `drawn by ${names[owner]}`;
  return `${edgeName(rows, cols, id)}: ${state}${o.last ? ', last move' : ''}${o.ghost ? ', lined up' : ''}`;
}

/** "Box row 2, column 3: Robin's" */
export function boxLabel(cols: number, box: number, owner: Seat | null, names: readonly [string, string]): string {
  const where = `Box row ${Math.floor(box / cols) + 1}, column ${(box % cols) + 1}`;
  return `${where}: ${owner === null ? 'open' : possessive(names[owner])}`;
}

/** 'Captured by Sam: 2 light pawns, 1 light rook' */
export function rowLabel(label: string, pieces: readonly { kind?: string; side: Seat; count: number }[], tones: readonly [Tone, Tone]): string {
  const parts = pieces.filter((p) => p.count > 0).map((p) => plural(p.count, `${tones[p.side]} ${pieceWord(p.kind ?? 'disc')}`));
  return `${label}: ${parts.length ? parts.join(', ') : 'none yet'}`;
}

export const LOOK_HEADINGS = { pieceStyle: 'Pieces', boardTheme: 'Board' } as const;
/** Without names, a side is called by its tone. */
export const toneNames = (tones: readonly [Tone, Tone]): [string, string] => [`the ${tones[0]} side`, `the ${tones[1]} side`];
export const BOARD_LABEL = 'Board';
export const EDGE_LABEL = 'Dots and boxes grid';
