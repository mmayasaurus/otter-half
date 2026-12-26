// The only file that touches the inside of chess.js (spec 4.3). Everything else sees plain cells 0-63 (a8 = 0, h1 = 63),
// colours and the small `Raw` board below. engine.test.ts fails first if an upgrade of the package moves anything.
import { Chess } from 'chess.js';
import type { Seat } from '@/kits/table-core-kit';

export type Piece = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Promo = 'q' | 'r' | 'b' | 'n';
export type Colour = 'w' | 'b';

/** A move of the raw generator. Squares are 0x88 numbers: use `cellOf`. */
export interface RawMove {
  from: number;
  to: number;
  piece: Piece;
  captured?: Piece;
  promotion?: Promo;
  flags: number;
}
/** A mutable board: `make` and `undo` must be paired. */
export interface Raw {
  /** By 0x88 square; every other block of eight is off the board. */
  board: ArrayLike<{ type: Piece; color: Colour } | undefined>;
  turn(): Colour;
  /** Half-moves since the last capture or pawn move. */
  half(): number;
  /** `legal` false also lists the moves that would leave the mover's king attacked. */
  moves(legal: boolean): RawMove[];
  make(m: RawMove): void;
  undo(): void;
  kingAttacked(c: Colour): boolean;
}

interface Internals {
  _board: Raw['board'];
  _turn: Colour;
  _halfMoves: number;
  _moves(o: { legal: boolean }): RawMove[];
  _makeMove(m: RawMove): void;
  _undoMove(): unknown;
  _isKingAttacked(c: Colour): boolean;
}
export const INTERNALS = ['_board', '_turn', '_halfMoves', '_moves', '_makeMove', '_undoMove', '_isKingAttacked'] as const;

export function open(fen: string): { chess: Chess; raw: Raw } {
  const chess = new Chess(fen);
  const inside = chess as unknown as Internals;
  for (const name of INTERNALS) {
    if (inside[name] === undefined) throw new Error(`chess.js no longer has ${name}: engine.ts needs another look before this version can be used.`);
  }
  const raw: Raw = {
    board: inside._board,
    turn: () => inside._turn,
    half: () => inside._halfMoves,
    moves: (legal) => inside._moves({ legal }),
    make: (m) => inside._makeMove(m),
    undo: () => void inside._undoMove(),
    kingAttacked: (c) => inside._isKingAttacked(c),
  };
  return { chess, raw };
}

export const cellOf = (sq0x88: number): number => (sq0x88 >> 4) * 8 + (sq0x88 & 7);

// ---- squares, colours and seats --------------------------------------------------------------------------------

export const fileOf = (cell: number): number => cell & 7;
/** 0 is the eighth rank, 7 the first: the order cells are numbered in. */
export const rowOf = (cell: number): number => cell >> 3;
export const squareOf = (cell: number): string => `${'abcdefgh'[fileOf(cell)]}${8 - rowOf(cell)}`;
export const cellNamed = (square: string): number => (8 - Number(square[1])) * 8 + 'abcdefgh'.indexOf(square[0]!);
export const isCell = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 64;

export const otherColour = (c: Colour): Colour => (c === 'w' ? 'b' : 'w');
/** The two conversions between seats and colours. Nothing else may assume that a seat has a colour. */
export const colourOf = (seat: Seat, light: Seat): Colour => (seat === light ? 'w' : 'b');
export const seatOf = (colour: Colour, light: Seat): Seat => (colour === 'w' ? light : light === 0 ? 1 : 0);

// ---- reading a position ----------------------------------------------------------------------------------------

export interface Man {
  cell: number;
  piece: Piece;
  colour: Colour;
}

export interface FenParts {
  men: Man[];
  turn: Colour;
  castling: string;
  half: number;
  no: number;
}

/** Reads a FEN without starting the engine: cheap enough for every render. */
export function readFen(fen: string): FenParts {
  const [placement = '', turn, castling = '-', , half, no] = fen.split(' ');
  const men: Man[] = [];
  let cell = 0;
  for (const ch of placement) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') cell += Number(ch);
    else {
      const piece = ch.toLowerCase();
      men.push({ cell, piece: piece as Piece, colour: ch === piece ? 'b' : 'w' });
      cell += 1;
    }
  }
  return { men, turn: turn === 'b' ? 'b' : 'w', castling, half: Number(half), no: Number(no) };
}

export const kingCell = (men: readonly Man[], colour: Colour): number => men.find((m) => m.piece === 'k' && m.colour === colour)?.cell ?? -1;

/** One legal move in cells. */
export interface CellMove {
  from: number;
  to: number;
  promo?: Promo;
}

const CACHE_SIZE = 64;
const cache = new Map<string, readonly CellMove[]>();

/** Legal moves of the side to move, in chess.js order; a promotion is four moves. Remembered per FEN, only to save time. */
export function legalFrom(fen: string): readonly CellMove[] {
  const known = cache.get(fen);
  if (known) return known;
  const list = open(fen).raw.moves(true).map((m): CellMove => ({ from: cellOf(m.from), to: cellOf(m.to), ...(m.promotion ? { promo: m.promotion } : {}) }));
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!);
  cache.set(fen, list);
  return list;
}
