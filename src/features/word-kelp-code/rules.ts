// Kelp Code's rules (spec 4 and 5): plain data in, plain data out. No React, no storage.
import { IllegalMove } from '@/core/match/game';
import type { MatchResult, Turn } from '@/core/match/game';
import { isSolved, scoreSealed, unsealWord } from '@/kits/word-kit';
import type { Dictionary, Mark, MemberId, SealedWord, Word } from '@/kits/word-kit';

export const LENGTHS = [4, 5, 6] as const;
export const MAX_GUESSES = 10;
export const MISS_SCORE = 11;
export const PLATE_MAX = 3;
export const NUDGE_GAP_MS = 3_600_000;
export const NUDGE_MAX = 2;

export type Len = (typeof LENGTHS)[number];
export interface DuelCfg { v: 1; length: Len; style: 'marks'; holdCourse: boolean }

/** word-kelp-code.invites */
export interface Invite {
  cfg: DuelCfg;
  from: MemberId;
  to: MemberId;
  sealed: SealedWord;
  deep: boolean;
  status: 'open' | 'accepted' | 'passed';
  reply?: { sealed: SealedWord; deep: boolean };
  rematchOf?: string;
  sentAt: number;
  nudgedAt?: number;
  nudges?: number;
}
/** word-kelp-code.secrets (private) */
export interface Secret { word: Word; deep: boolean; setAt: number }
/** word-kelp-code.guesses: `<matchId>.<seat>.<nn>` or the let-go marker `<matchId>.<seat>.x` */
export type GuessDoc = { w: Word } | { letGo: true };
/** word-kelp-code.flags */
/** `toldAt`: I have told the activity feed about this duel, which waits until both of us have watched the reveal. */
export interface Flags { seenAt?: number; toldAt?: number; nudgedAt?: number; nudges?: number }

export type SeatIndex = 0 | 1;
export interface Hidden { sealed: SealedWord; deep: boolean }
export interface KelpConfig extends DuelCfg {
  inviteId: string;
  challenger: MemberId;
  /** Keyed by the member who HID the word. */
  hid: Record<MemberId, Hidden>;
}
export type ClosedStatus = 'cracked' | 'washed' | 'let-go';
export type Board = { status: 'open' } | { status: ClosedStatus; guesses: Word[]; closedAt: number };
export interface Seat {
  member: MemberId;
  /** The word this seat hid; the other seat cracks it. */
  hid: SealedWord;
  hidDeep: boolean;
  /** This seat's attempt at the other seat's word. */
  board: Board;
}
export interface KelpState { v: 1; cfg: DuelCfg; inviteId: string; challenger: MemberId; seats: [Seat, Seat] }
export type KelpMove = { t: 'close'; guesses: Word[]; letGo?: boolean };

export const isLen = (n: number): n is Len => (LENGTHS as readonly number[]).includes(n);
export const other = (seat: SeatIndex): SeatIndex => (seat === 0 ? 1 : 0);

// ---- boards -----------------------------------------------------------------------------------------------------

export interface Row { word: Word; marks: Mark[] }
/** One partner's board as a screen needs it, open or closed. */
export interface BoardView { status: 'open' | ClosedStatus; rows: Row[] }

/** The lowest anchored spot a guess drops, or null when it holds course. `pos` is 0-based. */
export function holdCourseBreak(rows: readonly Row[], guess: Word): { pos: number; letter: string } | null {
  for (let pos = 0; pos < guess.length; pos++) {
    const anchor = rows.find((row) => row.marks[pos] === 'anchored');
    if (anchor && anchor.word[pos] !== guess[pos]) return { pos, letter: anchor.word[pos] };
  }
  return null;
}

/**
 * Turns stored guesses into a board. Two devices of one partner can interleave their writes, so anything the closing
 * move would refuse (a repeat, a broken hold-course rule, words after the crack) is left out here.
 */
export function boardFromGuesses(
  sealed: SealedWord, words: readonly Word[], opts: { holdCourse?: boolean; letGo?: boolean } = {},
): BoardView {
  const rows: Row[] = [];
  for (const word of words) {
    if (rows.length >= MAX_GUESSES || (rows.length > 0 && isSolved(rows[rows.length - 1].marks))) break;
    if (word.length !== sealed.n || !/^[a-z]+$/.test(word) || rows.some((row) => row.word === word)) continue;
    if (opts.holdCourse && holdCourseBreak(rows, word)) continue;
    rows.push({ word, marks: scoreSealed(sealed, word) });
  }
  const last = rows[rows.length - 1];
  const status = last && isSolved(last.marks) ? 'cracked' : rows.length >= MAX_GUESSES ? 'washed' : opts.letGo ? 'let-go' : 'open';
  return { status, rows };
}

export const guessId = (matchId: string, seat: SeatIndex, index: number): string =>
  `${matchId}.${seat}.${String(index).padStart(2, '0')}`;
export const letGoId = (matchId: string, seat: SeatIndex): string => `${matchId}.${seat}.x`;

/** The unbroken run of stored guesses from index 0; later orphans are ignored. `next` is where the next one goes. */
export function guessRun(
  byId: ReadonlyMap<string, GuessDoc>, matchId: string, seat: SeatIndex,
): { words: Word[]; next: number; letGo: boolean } {
  const words: Word[] = [];
  for (;;) {
    const doc = byId.get(guessId(matchId, seat, words.length));
    if (!doc || !('w' in doc)) break;
    words.push(doc.w);
  }
  return { words, next: words.length, letGo: byId.has(letGoId(matchId, seat)) };
}

/** A seat's board: the match's own copy once it is closed there, the stored guesses until then. */
export function seatBoard(state: KelpState, seat: SeatIndex, run: { words: readonly Word[]; letGo: boolean }): BoardView {
  const { board } = state.seats[seat];
  const target = state.seats[other(seat)].hid;
  if (board.status === 'open') {
    return boardFromGuesses(target, run.words, { holdCourse: state.cfg.holdCourse, letGo: run.letGo });
  }
  return { status: board.status, rows: board.guesses.map((word) => ({ word, marks: scoreSealed(target, word) })) };
}

// ---- the match ----------------------------------------------------------------------------------------------------

export function setupState(players: readonly MemberId[], config: KelpConfig): KelpState {
  const { length, holdCourse, inviteId, challenger, hid } = config;
  const seat = (member: MemberId): Seat => ({
    member, hid: hid[member].sealed, hidDeep: hid[member].deep, board: { status: 'open' },
  });
  return {
    v: 1, cfg: { v: 1, length, style: 'marks', holdCourse }, inviteId, challenger,
    seats: [seat(players[0]), seat(players[1])],
  };
}

/** Why a closing move is refused. The code is the IllegalMove message. */
export type CloseFault = 'board-closed' | 'too-many' | 'bad-word' | 'repeat' | 'early-crack' | 'hold-course' | 'not-finished';
const refuse = (reason: CloseFault): never => {
  throw new IllegalMove(reason);
};

/** The one move of the game: copy a finished board into the match. */
export function closeBoard(state: KelpState, move: KelpMove, seat: SeatIndex, now: number): KelpState {
  if (state.seats[seat].board.status !== 'open') refuse('board-closed');
  const target = state.seats[other(seat)].hid;
  const { guesses } = move;
  if (guesses.length > MAX_GUESSES) refuse('too-many');
  const rows: Row[] = [];
  for (const word of guesses) {
    if (typeof word !== 'string' || word.length !== state.cfg.length || !/^[a-z]+$/.test(word)) refuse('bad-word');
    if (rows.some((row) => row.word === word)) refuse('repeat');
    if (rows.length > 0 && isSolved(rows[rows.length - 1].marks)) refuse('early-crack');
    if (state.cfg.holdCourse && holdCourseBreak(rows, word)) refuse('hold-course');
    rows.push({ word, marks: scoreSealed(target, word) });
  }
  const cracked = rows.length > 0 && isSolved(rows[rows.length - 1].marks);
  if (!cracked && rows.length < MAX_GUESSES && move.letGo !== true) refuse('not-finished');
  const status: ClosedStatus = cracked ? 'cracked' : rows.length >= MAX_GUESSES ? 'washed' : 'let-go';
  const seats: [Seat, Seat] = [...state.seats];
  seats[seat] = { ...seats[seat], board: { status, guesses: [...guesses], closedAt: now } };
  return { ...state, seats };
}

export function whoIsOpen(state: KelpState): Turn {
  const [a, b] = state.seats.map((s) => s.board.status === 'open');
  return a && b ? 'both' : a ? 0 : b ? 1 : null;
}

export const boardScore = (board: { status: Board['status']; guesses?: readonly Word[] }): number =>
  board.status === 'cracked' ? (board.guesses?.length ?? MISS_SCORE) : MISS_SCORE;

export function outcome(state: KelpState): MatchResult | null {
  if (whoIsOpen(state) !== null) return null;
  const [a, b] = state.seats.map((s) => boardScore(s.board));
  if (a !== b) return { winner: a < b ? 0 : 1, reason: 'fewer' };
  return { winner: 'draw', reason: a === MISS_SCORE ? 'both-away' : 'in-sync' };
}

// ---- verdicts -------------------------------------------------------------------------------------------------------

export type VerdictKind =
  | 'in-sync' | 'both-away' | 'win' | 'loss' | 'only-me' | 'only-them' | 'called-off-me' | 'called-off-them';
export interface Verdict {
  kind: VerdictKind;
  /** My guesses (11 when I did not crack it) and the gap between us. */
  mine: number;
  diff: number;
}

/** The result as one partner reads it. */
export function verdictFor(state: KelpState, result: MatchResult, mySeat: SeatIndex): Verdict {
  const mine = boardScore(state.seats[mySeat].board);
  const theirs = boardScore(state.seats[other(mySeat)].board);
  const verdict = (kind: VerdictKind): Verdict => ({ kind, mine, diff: Math.abs(mine - theirs) });
  if (result.reason === 'resign') return verdict(result.winner === mySeat ? 'called-off-them' : 'called-off-me');
  if (mine === theirs) return verdict(mine === MISS_SCORE ? 'both-away' : 'in-sync');
  if (theirs === MISS_SCORE) return verdict('only-me');
  if (mine === MISS_SCORE) return verdict('only-them');
  return verdict(mine < theirs ? 'win' : 'loss');
}

/**
 * The word a seat hid, for the reveal: from its owner's opened secret, the guess that cracked it, or the seal itself.
 * It never waits for the other phone. Call it only once the match is over.
 */
export function hiddenWord(state: KelpState, hider: SeatIndex, secret?: Pick<Secret, 'word'>): Word | null {
  if (secret) return secret.word;
  const { board } = state.seats[other(hider)];
  if (board.status === 'cracked') return board.guesses[board.guesses.length - 1];
  try {
    return unsealWord(state.seats[hider].hid);
  } catch {
    return null; // a damaged seal: only the owner's phone can still tell
  }
}

// ---- hiding a word --------------------------------------------------------------------------------------------------

export type Commonness = 'common' | 'deep' | 'raft';

/**
 * How well known a word is. `deep` follows the dictionary's own idea of a deep find, so everyday plurals and familiar
 * words that are merely absent from the answer lists still count as fair game.
 */
export function commonness(dict: Pick<Dictionary, 'inBase' | 'isDeepFind'>, word: Word): Commonness {
  if (!dict.inBase(word)) return 'raft';
  return dict.isDeepFind(word) ? 'deep' : 'common';
}

export const hasDoubleLetter = (word: Word): boolean => new Set(word).size < word.length;

// ---- plate and nudges -------------------------------------------------------------------------------------------------

/** How many duels a member still owes a move on: their open invites plus live matches whose board is still open. */
export function plate(
  member: MemberId, invites: readonly Pick<Invite, 'from' | 'status'>[], boards: readonly { live: boolean; status: BoardView['status'] }[],
): number {
  return (
    invites.filter((i) => i.from === member && i.status === 'open').length +
    boards.filter((b) => b.live && b.status === 'open').length
  );
}

export function mayNudge(waitingSince: number, past: { nudgedAt?: number; nudges?: number } | undefined, now: number): boolean {
  if (now - waitingSince < NUDGE_GAP_MS || (past?.nudges ?? 0) >= NUDGE_MAX) return false;
  return past?.nudgedAt === undefined || now - past.nudgedAt >= NUDGE_GAP_MS;
}

/** Mean guesses over cracked boards, one decimal; null when nothing was cracked. */
export function averageGuesses(boards: readonly BoardView[]): number | null {
  const cracked = boards.filter((b) => b.status === 'cracked');
  if (cracked.length === 0) return null;
  return Math.round((cracked.reduce((sum, b) => sum + b.rows.length, 0) / cracked.length) * 10) / 10;
}
