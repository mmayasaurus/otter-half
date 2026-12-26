// The stored shape of a game and the two Match kit games. The log is the only truth; everything else is replayed.
import { defineGame, IllegalMove } from '@/core/match/game';
import type { GameDef, MatchResult } from '@/core/match/game';
import {
  REASON_COPY, RULES_VERSION, checkStructure, coopRating, decodeMove, decodeMoves, finalScores, replay, summarise,
} from '@/kits/word-tiles-kit';
import type { CoopRating, FinalResult, HistoryEntry, Move, Seat, TileMode, TileState } from '@/kits/word-tiles-kit';
import { copy } from '../data/copy';
import { MIN_MOVES, MODULE, NOTE_MAX, PAR_MIN, STALE_DAYS } from '../config';
import { lateStart } from './late-game';

export interface RaftStored {
  seed: number;
  mode: TileMode;
  rulesVersion: number;
  /** One short code per turn, append-only. */
  log: string[];
  /** Build only: stored once, with the first move that carries it. */
  par?: number;
  lexVersion?: string;
  /** Move index → a few words sent along with that move. */
  notes?: Record<string, string>;
}
export interface RaftMove {
  code: string;
  note?: string;
  par?: number;
  lexVersion?: string;
}
export interface RaftConfig {
  mode: 'versus' | 'coop';
  name: string;
  /** Development builds only: start near the end of a recorded game. */
  late?: true;
}

const MEMO_SIZE = 8;
const memo = new Map<string, TileState>();

/** The position a log leads to. The last few are kept: rules, lists and screens ask for the same one many times. */
export function replayCached(s: Pick<RaftStored, 'seed' | 'mode' | 'log'>): TileState {
  const key = `${s.seed}|${s.mode}|${s.log.join(' ')}`;
  let state = memo.get(key);
  if (state) memo.delete(key);
  else state = replay(s.seed, s.mode, decodeMoves(s.log));
  memo.set(key, state);
  if (memo.size > MEMO_SIZE) memo.delete(memo.keys().next().value!);
  return state;
}

export function cleanNote(note: unknown): string {
  if (typeof note !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const flat = note.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(flat).slice(0, NOTE_MAX).join('').trim();
}

/** Who has won, told from a finished position alone. */
export function resultFrom(state: TileState, par?: number): MatchResult | null {
  if (state.phase !== 'over') return null;
  const final = finalScores(state);
  const base = { reason: state.endReason ?? 'over', scores: final.scores };
  if (state.mode === 'coop') return { winner: par == null || final.shared! >= par ? 'both' : 'nobody', ...base };
  return { winner: final.winner!, ...base };
}
export const resultOf = (s: RaftStored): MatchResult | null => resultFrom(replayCached(s), s.par);

export function ratingOf(final: FinalResult, par: number | undefined): CoopRating | null {
  return par == null || final.shared === null ? null : coopRating(final.shared, par);
}

/** 'ANCHOR for 48', 'swapped 3 tiles', 'passed' */
export function moveInWords(entry: HistoryEntry): string {
  if (entry.move.kind === 'pass') return 'passed';
  if (entry.move.kind === 'swap') return entry.move.letters.length === 1 ? 'swapped a tile' : `swapped ${entry.move.letters.length} tiles`;
  return `${entry.words[0]!.word.toUpperCase()} for ${entry.score}`;
}

/** The same as something somebody did: 'played ANCHOR for 48' */
export const deedOf = (entry: HistoryEntry): string => `${entry.move.kind === 'place' ? 'played ' : ''}${moveInWords(entry)}`;

/** One line for "your turn" notices. Never anything about a rack. */
export function summaryOf(s: RaftStored): string {
  const state = replayCached(s);
  const last = state.history.at(-1);
  if (!last) return '';
  const left = state.bagCount === 0 ? 'the bag is empty' : `${state.bagCount} tiles left`;
  const note = s.notes?.[state.history.length - 1];
  return `${moveInWords(last)} · ${left}${note ? ` · “${note}”` : ''}`;
}

/** The feed's one line about a finished game; it follows the name of whoever's phone posts it. */
export function storyOf(state: TileState, par: number | undefined, seat: Seat, opponentName: string): string {
  const final = finalScores(state);
  const top = summarise(state).bestPlay;
  const best = top ? copy.feed.best(top.word.toUpperCase(), top.score) : '';
  const [mine, theirs] = seat === 0 ? final.scores : [final.scores[1], final.scores[0]];
  const { feed } = copy;
  if (state.mode === 'coop') return feed.built(final.shared ?? 0, opponentName, par, best);
  if (final.winner === 'draw') return feed.drew(mine, opponentName, best);
  return final.winner === seat ? feed.won(mine, theirs, opponentName, best) : feed.lost(theirs, mine, opponentName, best);
}

function decode(code: unknown): Move {
  try {
    return decodeMove(String(code));
  } catch {
    throw new IllegalMove(REASON_COPY.malformed);
  }
}

const shared: Omit<GameDef<RaftStored, RaftMove, RaftConfig>, 'id' | 'name'> = {
  setup: ({ rng, config }) => ({
    ...(import.meta.env.DEV && config.late ? lateStart() : { seed: rng.int(0, 0xffffffff), log: [] }),
    mode: config.mode,
    rulesVersion: RULES_VERSION,
  }),
  turn: (s) => {
    const state = replayCached(s);
    return state.phase === 'over' ? null : state.turn;
  },
  move: (s, m, seat: Seat) => {
    const state = replayCached(s);
    if (state.turn !== seat) throw new IllegalMove('Hold on, it is not your turn yet.');
    // No dictionary here: words were checked on the phone that played them, and a log replays the same for ever.
    const check = checkStructure(state, decode(m.code));
    if (!check.ok) throw new IllegalMove(REASON_COPY[check.reason]);
    const next: RaftStored = { ...s, log: [...s.log, m.code] };
    const note = cleanNote(m.note);
    if (note) next.notes = { ...s.notes, [s.log.length]: note };
    if (s.mode === 'coop' && s.par == null && Number.isInteger(m.par) && m.par! >= PAR_MIN) {
      next.par = m.par;
      if (m.lexVersion) next.lexVersion = m.lexVersion;
    }
    return next;
  },
  result: resultOf,
  summary: summaryOf,
  feedText: (match, seat, opponentName) => storyOf(replayCached(match.state), match.state.par, seat, opponentName),
  icon: '🪵',
  historyLimit: 1,
  minMoves: MIN_MOVES,
  staleDays: STALE_DAYS,
  rewards: { finish: 10, win: 5, xp: 10, coopWinPearls: 1 },
};

export const versusGame = defineGame<RaftStored, RaftMove, RaftConfig>({ ...shared, id: MODULE, name: 'Raft Tiles' });
export const buildGame = defineGame<RaftStored, RaftMove, RaftConfig>({
  ...shared, id: `${MODULE}.coop`, name: 'Raft Tiles Build', coop: true,
});
