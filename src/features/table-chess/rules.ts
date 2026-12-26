// Chess as a table game (spec 4). chess.js decides what is legal; this file adds seats, repetition, the draw rules,
// Head Start and the move text. Pure: it also runs in the Tide's worker.
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Outcome, Seat, TableEvent, TableGame } from '@/kits/table-core-kit';
import { WHY } from './content';
import { cellNamed, colourOf, fileOf, isCell, kingCell, legalFrom, open, readFen, rowOf, seatOf, squareOf } from './engine';
import type { CellMove, Piece, Promo } from './engine';
import { describe, explainIllegal } from './explain';

export type { Piece, Promo } from './engine';
/** v1 has no options. */
export type ChessRules = Record<string, never>;

export type ChessMove =
  /** Cells 0-63, a8 = 0, h1 = 63. */
  | { t: 'move'; from: number; to: number; promo?: Promo }
  /** Calls a threefold or fifty-move draw instead of moving. */
  | { t: 'claim' };

export type OddsPiece = 'knight' | 'rook' | 'queen';

export interface ChessState {
  /** The full six-field FEN. */
  fen: string;
  light: Seat;
  odds: { giver: Seat; piece: OddsPiece } | null;
  /** Half-moves played in this match. */
  ply: number;
  /** Position keys since the last capture or pawn move, newest last. */
  reps: string[];
  last: { from: number; to: number } | null;
  /** The side to move is in check. */
  check: boolean;
  /** Letters captured BY each seat, in order. */
  taken: [string, string];
  over: Outcome | null;
}

export type ChessEvent = TableEvent &
  (
    | {
        t: 'move'; seat: Seat; no: number; light: boolean; from: number; to: number; piece: Piece; san: string;
        captured?: { piece: Piece; cell: number }; rook?: { from: number; to: number }; promo?: Promo; ep?: true;
        check?: true; mate?: true;
        /** The king now in check. */
        kingCell?: number;
      }
    | { t: 'claim'; seat: Seat; reason: ClaimReason }
    /** A draw the table declares; not sent for checkmate. */
    | { t: 'end'; seat: Seat; reason: string }
  );
export type MoveEvent = Extract<ChessEvent, { t: 'move' }>;
export type ClaimReason = 'threefold' | 'fifty';

const CLAIM_REPEATS = 3;
const CLAIM_HALF = 100;
const AUTO_REPEATS = 5;
const AUTO_HALF = 150;

// ---- positions -------------------------------------------------------------------------------------------------

/** 53 bits of the first four FEN fields: placement, side to move, castling rights and a usable en passant square. */
export function keyOf(fen: string): string {
  const t = fen.split(' ').slice(0, 4).join(' ');
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const halfOf = (fen: string): number => Number(fen.split(' ')[4]);
/** Whose turn the position says it is, also after the match has ended. */
export const sideToMove = (s: ChessState): Seat => seatOf(s.fen.split(' ')[1] === 'b' ? 'b' : 'w', s.light);
/** How often the present position has stood on the board. */
export const repeats = (s: Pick<ChessState, 'reps'>): number => {
  const newest = s.reps[s.reps.length - 1];
  return s.reps.filter((k) => k === newest).length;
};
/** Number of the last move played, as the notation counts. */
export const moveNo = (s: Pick<ChessState, 'ply'>): number => Math.ceil(s.ply / 2);
/** The king in check, or null. */
export function checkedKing(s: ChessState): number | null {
  if (!s.check) return null;
  const { men, turn } = readFen(s.fen);
  return kingCell(men, turn);
}

/** Why the player to move could call a draw now, or null. */
export function claimable(s: ChessState): ClaimReason | null {
  if (s.over) return null;
  if (repeats(s) >= CLAIM_REPEATS) return 'threefold';
  return halfOf(s.fen) >= CLAIM_HALF ? 'fifty' : null;
}

const WORTH: Record<Piece, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** Who has more on the board, and by how much. Counted from the board, so promotions and Head Start are in it. */
export function materialLead(s: ChessState): { seat: Seat; by: number } | null {
  const sum: [number, number] = [0, 0];
  for (const m of readFen(s.fen).men) sum[seatOf(m.colour, s.light)] += WORTH[m.piece];
  const by = sum[0] - sum[1];
  return by === 0 ? null : { seat: by > 0 ? 0 : 1, by: Math.abs(by) };
}

// ---- setup -----------------------------------------------------------------------------------------------------

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ODDS: Record<OddsPiece, { square: string; right?: string }> = {
  knight: { square: 'b' }, rook: { square: 'a', right: 'Q' }, queen: { square: 'd' },
};
const isOdds = (id: string): id is OddsPiece => Object.hasOwn(ODDS, id);

/** The starting position when one side plays without a piece. */
export function oddsFen(piece: OddsPiece, giverIsLight: boolean): string {
  const { square, right } = ODDS[piece];
  const cell = cellNamed(`${square}${giverIsLight ? 1 : 8}`);
  const rows = START.split(' ')[0]!.split('/');
  const home = rows[rowOf(cell)]!;
  rows[rowOf(cell)] = `${home.slice(0, fileOf(cell))}1${home.slice(fileOf(cell) + 1)}`;
  const castling = right ? 'KQkq'.replace(giverIsLight ? right : right.toLowerCase(), '') : 'KQkq';
  return `${rows.join('/')} w ${castling} - 0 1`;
}

// ---- moves -----------------------------------------------------------------------------------------------------

const TEXT = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;
export const encode = (m: ChessMove): string => (m.t === 'claim' ? '=' : `${squareOf(m.from)}${squareOf(m.to)}${m.promo ?? ''}`);
export function decode(text: string): ChessMove {
  if (text === '=') return { t: 'claim' };
  const hit = TEXT.exec(text);
  if (!hit) throw new Error(`table-chess: "${text}" is not a move`);
  const promo = hit[3] as Promo | undefined;
  return { t: 'move', from: cellNamed(hit[1]!), to: cellNamed(hit[2]!), ...(promo ? { promo } : {}) };
}

const same = (a: CellMove, b: CellMove): boolean => a.from === b.from && a.to === b.to && a.promo === b.promo;

function applyClaim(s: ChessState, seat: Seat): { state: ChessState; events: ChessEvent[] } {
  const reason = claimable(s);
  if (!reason) throw new IllegalMoveError(WHY.noClaim);
  return { state: { ...s, over: { kind: 'draw', reason } }, events: [{ t: 'claim', seat, reason }] };
}

/** Why a move that fits otherwise is refused: a pawn needs its new piece, and only a pawn gets one. */
function promoProblem(s: ChessState, m: CellMove): string | null {
  const fits = legalFrom(s.fen).find((x) => x.from === m.from && x.to === m.to);
  return !fits ? null : fits.promo && !m.promo ? WHY.choosePiece : WHY.noChoice;
}

function applyMove(s: ChessState, m: CellMove, seat: Seat): { state: ChessState; events: ChessEvent[] } {
  if (!isCell(m.from) || !isCell(m.to) || !legalFrom(s.fen).some((x) => same(x, m))) {
    throw new IllegalMoveError(explainIllegal(s, m, seat) ?? promoProblem(s, m) ?? WHY.notNow);
  }
  const { chess } = open(s.fen);
  const no = chess.moveNumber();
  const done = chess.move({ from: squareOf(m.from), to: squareOf(m.to), ...(m.promo ? { promotion: m.promo } : {}) });
  const fen = chess.fen();
  const half = halfOf(fen);
  const key = keyOf(fen);
  const reps = half === 0 ? [key] : [...s.reps, key];
  const check = chess.isCheck();
  const mate = chess.isCheckmate();
  const taken: [string, string] = [s.taken[0], s.taken[1]];
  if (done.captured) taken[seat] += done.captured;

  const over: Outcome | null = mate ? { kind: 'win', winner: seat, reason: 'checkmate' }
    : chess.isStalemate() ? { kind: 'draw', reason: 'stalemate' }
    : chess.isInsufficientMaterial() ? { kind: 'draw', reason: 'material' }
    : repeats({ reps }) >= AUTO_REPEATS ? { kind: 'draw', reason: 'fivefold' }
    : half >= AUTO_HALF ? { kind: 'draw', reason: 'seventy-five' }
    : null;

  const row = m.from - fileOf(m.from);
  const passing = done.isEnPassant();
  const rook = done.isKingsideCastle() ? { from: row + 7, to: row + 5 } : done.isQueensideCastle() ? { from: row, to: row + 3 } : null;
  const them = colourOf(otherSeat(seat), s.light);
  const event: ChessEvent = {
    t: 'move', seat, no, light: seat === s.light, from: m.from, to: m.to, piece: done.piece, san: done.san,
    ...(done.captured ? { captured: { piece: done.captured, cell: passing ? row + fileOf(m.to) : m.to } } : {}),
    ...(rook ? { rook } : {}),
    ...(m.promo ? { promo: m.promo } : {}),
    ...(passing ? { ep: true as const } : {}),
    ...(check ? { check: true as const, kingCell: kingCell(readFen(fen).men, them) } : {}),
    ...(mate ? { mate: true as const } : {}),
  };
  return {
    state: { ...s, fen, ply: s.ply + 1, reps, last: { from: m.from, to: m.to }, check, taken, over },
    events: over?.kind === 'draw' ? [event, { t: 'end', seat, reason: over.reason }] : [event],
  };
}

// ---- the game --------------------------------------------------------------------------------------------------

export const chessGame: TableGame<ChessState, ChessMove, ChessEvent, ChessRules> = {
  id: 'table-chess',
  version: 1,

  setup(_rules, _seed, ctx) {
    const light = ctx.firstSeat;
    const lift = ctx.headStart;
    const odds = lift && isOdds(lift.optionId) ? { giver: otherSeat(lift.forSeat), piece: lift.optionId } : null;
    const fen = odds ? oddsFen(odds.piece, odds.giver === light) : START;
    return { fen, light, odds, ply: 0, reps: [keyOf(fen)], last: null, check: false, taken: ['', ''], over: null };
  },

  toMove: (s) => (s.over ? null : sideToMove(s)),

  legalMoves(s, seat) {
    if (s.over || sideToMove(s) !== seat) return [];
    const moves: ChessMove[] = legalFrom(s.fen).map((m) => ({ t: 'move', ...m }));
    if (claimable(s)) moves.push({ t: 'claim' });
    return moves;
  },

  apply(s, m, seat) {
    if (s.over || sideToMove(s) !== seat) throw new IllegalMoveError(WHY.notNow);
    return m.t === 'claim' ? applyClaim(s, seat) : applyMove(s, m, seat);
  },

  outcome: (s) => s.over,
  explainIllegal: (s, attempt, seat) => explainIllegal(s, attempt, seat),
  describe,
  encode,
  decode,
};

