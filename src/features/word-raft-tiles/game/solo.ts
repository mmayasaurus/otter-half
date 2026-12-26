// My game against a visiting otter: one private document, moved along by these pure steps.
import { rng, seedFrom } from '@/core/gamekit/rng';
import { hashSeed } from '@/kits/word-kit';
import { REASON_COPY, RULES_VERSION, checkStructure, encodeMove, finalScores } from '@/kits/word-tiles-kit';
import type { BotLevel, HistoryEntry, Move, Rng, Seat, TileState } from '@/kits/word-tiles-kit';
import { MIN_MOVES, STRONG_TURN } from '../config';
import { BUBBLES } from '../data/copy';
import type { Trigger } from '../data/copy';
import { replayCached } from './defs';
import type { RaftStored } from './defs';
import { other } from './view';

export interface SoloDoc {
  v: 1;
  gameId: string;
  name: string;
  level: BotLevel;
  humanSeat: Seat;
  game: RaftStored;
  status: 'active' | 'finished' | 'abandoned';
  resigned?: true;
  /** Rewards and records went out on some device. */
  reported?: true;
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
}
export interface SoloLogDoc {
  level: BotLevel;
  name: string;
  scores: [number, number];
  humanSeat: Seat;
  outcome: 'win' | 'loss' | 'draw';
  bestWord: string | null;
  bestScore: number;
  finishedAt: number;
}

export function newSolo(o: { gameId: string; name: string; level: BotLevel; humanSeat: Seat; start: { seed: number; log: string[] }; at: number }): SoloDoc {
  return {
    v: 1, gameId: o.gameId, name: o.name, level: o.level, humanSeat: o.humanSeat,
    game: { ...o.start, mode: 'solo', rulesVersion: RULES_VERSION },
    status: 'active', startedAt: o.at, updatedAt: o.at, finishedAt: null,
  };
}

/** Appends a move of whichever seat is to play. Throws the kit's sentence when it is not legal. */
export function soloMove(doc: SoloDoc, move: Move, at: number): SoloDoc {
  if (doc.status !== 'active') throw new Error(REASON_COPY['game-over']);
  const check = checkStructure(replayCached(doc.game), move);
  if (!check.ok) throw new Error(REASON_COPY[check.reason]);
  const game = { ...doc.game, log: [...doc.game.log, encodeMove(move)] };
  const over = replayCached(game).phase === 'over';
  return { ...doc, game, updatedAt: at, ...(over ? { status: 'finished' as const, finishedAt: at } : {}) };
}

/** Far enough along to count: giving up now is a loss. */
export const soloCounts = (doc: SoloDoc): boolean => doc.game.log.length >= MIN_MOVES;

export function giveUp(doc: SoloDoc, at: number): SoloDoc {
  if (doc.status !== 'active') return doc;
  return soloCounts(doc)
    ? { ...doc, status: 'finished', resigned: true, updatedAt: at, finishedAt: at }
    : { ...doc, status: 'abandoned', updatedAt: at, finishedAt: at };
}

/** The otter's dice for one turn: the same game at the same point always rolls the same. */
export function rngFor(seed: number, n: number): Rng {
  const r = rng(seedFrom(seed, n));
  return () => r.next();
}

export function soloOutcome(doc: SoloDoc): { outcome: 'win' | 'loss' | 'draw'; scores: [number, number] } {
  const state = replayCached(doc.game);
  if (doc.resigned) return { outcome: 'loss', scores: [...state.scores] };
  const { scores, winner } = finalScores(state);
  return { scores, outcome: winner === 'draw' ? 'draw' : winner === doc.humanSeat ? 'win' : 'loss' };
}

/** The best word a seat laid, for a log row and the records. */
export function bestOf(state: TileState, seat: Seat): { word: string; score: number } | null {
  let best: { word: string; score: number } | null = null;
  for (const entry of state.history) {
    if (entry.seat === seat && entry.words[0] && entry.score > (best?.score ?? -1)) best = { word: entry.words[0].word, score: entry.score };
  }
  return best;
}

export function soloLogRow(doc: SoloDoc): SoloLogDoc {
  const best = bestOf(replayCached(doc.game), doc.humanSeat);
  return {
    level: doc.level, name: doc.name, humanSeat: doc.humanSeat, ...soloOutcome(doc),
    bestWord: best?.word ?? null, bestScore: best?.score ?? 0, finishedAt: doc.finishedAt ?? doc.updatedAt,
  };
}

/** Which moment the otter speaks to, if any; `index` is the move it reacts to. */
export function bubbleTrigger(state: TileState, humanSeat: Seat, outcome: 'win' | 'loss' | 'draw' | null): Trigger | 'small' | null {
  if (outcome) return outcome === 'win' ? 'lose' : outcome === 'loss' ? 'win' : 'draw';
  const last: HistoryEntry | undefined = state.history.at(-1);
  if (!last) return null;
  if (last.seat === humanSeat) {
    if (last.fullRack) return 'my-full-haul';
    return last.score >= STRONG_TURN ? 'my-big' : null;
  }
  if (last.move.kind !== 'place') return last.move.kind;
  if (last.score >= STRONG_TURN) return 'their-big';
  return state.history.findIndex((h) => h.seat === other(humanSeat)) === state.history.length - 1 ? 'open' : 'small';
}

export function bubbleLine(level: BotLevel, trigger: Trigger | 'small' | null, gameId: string, index: number): string | null {
  if (!trigger) return null;
  if (trigger === 'small') {
    if (hashSeed(gameId, String(index)) % 3 !== 0) return null;
    const pool = BUBBLES[level].small;
    return pool[hashSeed(gameId, 'small', String(index)) % pool.length]!;
  }
  return BUBBLES[level][trigger][hashSeed(gameId, trigger, String(index)) % 2]!;
}

