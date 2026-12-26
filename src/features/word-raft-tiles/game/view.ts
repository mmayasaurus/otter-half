// Everything a screen shows about a game, worked out from its replayed position. Pure.
import { hashSeed } from '@/kits/word-kit';
import {
  MOORING_CELL, REASON_COPY, cellName, finalScores, rowOf, colOf, tileValue, visibleRacks, PREMIUM_INFO,
} from '@/kits/word-tiles-kit';
import type { BotLevel, HistoryEntry, ScoredMove, Seat, StructureResult, TileState, ValidateResult } from '@/kits/word-tiles-kit';
import type { MatchResult } from '@/core/match/game';
import { MAX_ACTIVE } from '../config';
import { copy } from '../data/copy';
import type { MarginBand, Who } from '../data/copy';
import type { RaftStored } from './defs';

export type GameKind = 'versus' | 'coop' | 'solo';
/** Stands in the seat of a visiting otter. */
export const BOT = 'bot';

export interface GameView {
  kind: GameKind;
  id: string;
  name: string;
  stored: RaftStored;
  state: TileState;
  mySeat: Seat;
  myTurn: boolean;
  /** Played out or resigned. */
  finished: boolean;
  resignedBy: Seat | null;
  result: MatchResult | null;
  /** Member ids by seat; BOT for the otter. */
  players: readonly [string, string];
  level?: BotLevel;
  seriesGame: number;
  lastMoveAt: number | null;
}

export const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

// ---- what's left ------------------------------------------------------------------------------------------------

export interface Unseen {
  /** a–z and '?' */
  counts: Record<string, number>;
  total: number;
  vowels: number;
  consonants: number;
  blanks: number;
}

/** Tiles this seat cannot see. Built from what is visible, so it can never give the bag's order away. */
export function unseenTiles(state: TileState, seat: Seat): Unseen {
  const counts: Record<string, number> = { ...state.rules.distribution, '?': state.rules.blanks };
  const racks = visibleRacks(state, seat);
  for (const tile of state.board) if (tile) counts[tile.blank ? '?' : tile.letter]!--;
  for (const ch of [...racks.mine, ...(racks.theirs ?? [])]) counts[ch]!--;
  let vowels = 0;
  let consonants = 0;
  for (const [ch, n] of Object.entries(counts)) {
    if ('aeiou'.includes(ch)) vowels += n;
    else if (ch !== '?') consonants += n;
  }
  const blanks = counts['?']!;
  return { counts, total: vowels + consonants + blanks, vowels, consonants, blanks };
}

// ---- the preview strip ------------------------------------------------------------------------------------------

export interface Chip {
  word: string;
  score: number;
  base: number;
  multiplier: number;
  unknown: boolean;
}
export type StripModel =
  | { kind: 'over' }
  /** The last move of `entry`, or nothing has been played yet. */
  | { kind: 'banner'; entry: HistoryEntry | null }
  | { kind: 'reason'; text: string }
  /** `wait`: what the verdict still needs. */
  | { kind: 'words'; chips: Chip[]; bonus: number; total: number; unknown: boolean; wait: 'dictionary' | 'long' | null };

/** The verdict on an arrangement; `checked` is false while only its shape could be judged. */
export type Verdict = { checked: true; result: ValidateResult } | { checked: false; result: StructureResult };

export interface StripInput {
  finished: boolean;
  myTurn: boolean;
  last: HistoryEntry | null;
  verdict: Verdict | null;
  liveCheck: boolean;
  longLoading: boolean;
}

const chipsOf = (scored: ScoredMove, unknown: readonly string[]): Chip[] =>
  scored.words.map((w) => ({ word: w.word, score: w.score, base: w.base, multiplier: w.multiplier, unknown: unknown.includes(w.word) }));

export function stripModel({ finished, myTurn, last, verdict, liveCheck, longLoading }: StripInput): StripModel {
  if (finished) return { kind: 'over' };
  if (!myTurn || !verdict) return { kind: 'banner', entry: last };
  const { result, checked } = verdict;
  if (result.ok) {
    const { scored } = result;
    return { kind: 'words', chips: chipsOf(scored, []), bonus: scored.bonus, total: scored.score, unknown: false, wait: checked ? null : 'dictionary' };
  }
  if (result.reason !== 'unknown-word') return { kind: 'reason', text: REASON_COPY[result.reason] };
  const long = result.beyondDictionary && longLoading;
  return {
    kind: 'words', chips: chipsOf(result.scored, liveCheck && !long ? result.unknown : []), bonus: result.scored.bonus,
    total: result.scored.score, unknown: liveCheck || long, wait: long ? 'long' : null,
  };
}

/** The Play button: what it says and whether it answers. */
export function playButton(verdict: Verdict | null, longLoading: boolean): { enabled: boolean; score: number | null } {
  if (!verdict) return { enabled: false, score: null };
  const { result, checked } = verdict;
  if (result.ok) return { enabled: checked, score: result.scored.score };
  if (result.reason !== 'unknown-word') return { enabled: false, score: null };
  return { enabled: !(result.beyondDictionary && longLoading), score: result.scored.score };
}

export function unknownText(result: Extract<ValidateResult, { reason: 'unknown-word' }>, partner: string | null): string {
  const word = result.word.toUpperCase();
  if (result.beyondDictionary) return copy.unknown.long(word, partner);
  return result.unknown.length > 1 ? copy.unknown.many(word, result.unknown.length - 1) : copy.unknown.one(word);
}

// ---- turn texts -------------------------------------------------------------------------------------------------

/** What another scoreless turn of mine would do to the game; null when nothing worth a warning. */
export function stallText(state: TileState, seat: Seat, opponent: string): string | null {
  if (state.phase !== 'play') return null;
  const left = state.rules.stallTurns - state.scorelessStreak;
  if (left === 1) return seat === 1 ? copy.turn.stallEnds : copy.turn.stallEndsAfter(opponent);
  return left === 2 ? copy.turn.stallTwo : null;
}

export function finalTurnText(state: TileState, seat: Seat, opponent: string): string | null {
  if (state.phase !== 'final-turns') return null;
  if (state.turn !== seat) return copy.turn.finalWait(opponent);
  return state.endReason === 'stalled' ? copy.turn.finalStalled : copy.turn.finalOut(opponent);
}

export function praiseFor(score: number, seed: string): string | null {
  const band = copy.praise.find((p) => score >= p.from);
  return band ? band.lines[hashSeed(seed) % band.lines.length]! : null;
}

// ---- cells ------------------------------------------------------------------------------------------------------

/** One cell for a screen reader. */
export function cellLabel(state: TileState, cell: number, names: readonly [string, string]): string {
  const tile = state.board[cell];
  if (!tile) {
    const premium = PREMIUM_INFO[state.rules.premiums[cell]!];
    return `${cellName(cell)}${premium.name ? `, ${premium.name}, ${premium.effect}` : ''}, empty`;
  }
  const face = tile.blank ? `blank as ${tile.letter.toUpperCase()}` : `letter ${tile.letter.toUpperCase()}`;
  return `${cellName(cell)}, ${face}, worth ${tileValue(tile.letter, tile.blank, state.rules)}, played by ${names[tile.seat]}`;
}
export const draftLabel = (t: { cell: number; letter: string; blank: boolean }): string =>
  `${cellName(t.cell)}, your tile ${t.blank ? `blank as ${t.letter.toUpperCase()}` : t.letter.toUpperCase()}, not played yet`;

/** What a tap on a played tile or an empty premium cell tells. */
export function cellInfo(state: TileState, cell: number, names: readonly [string, string]): string | null {
  const tile = state.board[cell];
  if (!tile) {
    const premium = PREMIUM_INFO[state.rules.premiums[cell]!];
    return premium.name ? `${premium.name} · ${premium.effect}` : null;
  }
  const letter = tile.letter.toUpperCase();
  const face = tile.blank ? `blank as ${letter}` : letter;
  return `${face} · ${tileValue(tile.letter, tile.blank, state.rules)} · ${names[tile.seat]}, turn ${tile.move + 1}`;
}

/** The cells a swept word covers, as a box in board units. */
export function wordBox(cells: readonly number[]): { row: number; col: number; rows: number; cols: number } {
  const [a, b] = [cells[0] ?? MOORING_CELL, cells.at(-1) ?? MOORING_CELL];
  return { row: rowOf(a), col: colOf(a), rows: rowOf(b) - rowOf(a) + 1, cols: colOf(b) - colOf(a) + 1 };
}

// ---- lobby ------------------------------------------------------------------------------------------------------

interface LobbyGame {
  myTurn: boolean;
  lastMoveAt: number | null;
  startedAt: number;
}
/** Mine to move first, then the ones that wait; the newest move on top. */
export function sortForLobby<G extends LobbyGame>(games: readonly G[]): { mine: G[]; waiting: G[] } {
  const newest = (a: G, b: G) => (b.lastMoveAt ?? b.startedAt) - (a.lastMoveAt ?? a.startedAt);
  return { mine: games.filter((g) => g.myTurn).sort(newest), waiting: games.filter((g) => !g.myTurn).sort(newest) };
}
export const canLaunch = (activePartnerGames: number): boolean => activePartnerGames < MAX_ACTIVE;

// ---- result -----------------------------------------------------------------------------------------------------

export function marginBand(margin: number): MarginBand {
  if (margin <= 5) return 'whisker';
  if (margin <= 20) return 'close';
  return margin <= 60 ? 'clear' : 'big';
}

const pick = <T,>(lines: readonly T[], id: string): T => lines[hashSeed(id) % lines.length]!;
const lettersOf = (rack: readonly string[]): string => rack.map((ch) => (ch === '?' ? copy.result.blankTile : ch.toUpperCase())).join(', ');

export interface ResultModel {
  headline: string;
  outcome: 'win' | 'loss' | 'draw';
  margin: number;
  /** Final scores by seat, with the sum behind them; empty for a resigned game. */
  working: { seat: Seat; final: number; text: string }[];
}

/** Versus and Solo. `who` names the seats. */
export function resultModel(view: Pick<GameView, 'id' | 'state' | 'mySeat' | 'resignedBy'>, who: readonly [Who, Who]): ResultModel {
  const { state, mySeat, resignedBy } = view;
  if (resignedBy !== null) {
    return {
      headline: pick(copy.result.resigned, view.id)(who[other(resignedBy)], who[resignedBy]),
      outcome: resignedBy === mySeat ? 'loss' : 'win', margin: 0, working: [],
    };
  }
  const { scores, deductions, winner } = finalScores(state);
  const margin = Math.abs(scores[0] - scores[1]);
  const working = ([mySeat, other(mySeat)] as const).map((seat) => ({
    seat, final: scores[seat],
    text: copy.result.kept(state.scores[seat], deductions[seat], lettersOf(state.racks[seat]), scores[seat]),
  }));
  if (winner === 'draw' || winner === null) return { headline: pick(copy.result.draw, view.id)(scores[0]), outcome: 'draw', margin: 0, working };
  return {
    headline: pick(copy.result.headline[marginBand(margin)], view.id)(who[winner], margin),
    outcome: winner === mySeat ? 'win' : 'loss', margin, working,
  };
}
export const buildLine = (rating: keyof typeof copy.result.build, id: string): string => pick(copy.result.build[rating], id);

/** 'You won by 14' for a finished row in the lobby. */
export function outcomeWord(outcome: 'win' | 'loss' | 'draw', margin: number, opponent: string, resigned: boolean): string {
  const o = copy.result.outcome;
  if (outcome === 'draw') return o.draw;
  if (resigned) return outcome === 'win' ? o.resignWin : o.resignLoss;
  return outcome === 'win' ? o.win(margin) : o.loss(opponent, margin);
}
