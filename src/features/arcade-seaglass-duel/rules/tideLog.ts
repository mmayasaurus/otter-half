// Same Tide move logs: the codec, the biggest splash, and which logs still have to be stored (spec 4.8). Pure.
import { SG_CELLS, SG_SIZE, applyMove, createState, freePlayLevel, serializeState } from '@/kits/arcade-seaglass-kit';
import type { Move, MoveTally, SgState, Step } from '@/kits/arcade-seaglass-kit';
import { RULES_VERSION, TIDE_MOVES } from './constants';

const COLS = SG_SIZE.cols;
/** right, down, left, up */
const OFFSETS = [1, COLS, -1, -COLS] as const;

function lands(a: number, dir: number): boolean {
  const col = a % COLS;
  if (dir === 0) return col < COLS - 1;
  if (dir === 1) return a + COLS < SG_CELLS;
  if (dir === 2) return col > 0;
  return a >= COLS;
}

/** Two characters a swap. */
export function encodeMoves(moves: readonly Move[]): string {
  return moves.map(({ a, b }) => {
    const dir = OFFSETS.findIndex((offset) => a + offset === b);
    if (!Number.isInteger(a) || a < 0 || a >= SG_CELLS || dir < 0 || !lands(a, dir)) throw new Error(`Not a swap: ${a} to ${b}`);
    return (a * 4 + dir).toString(36).padStart(2, '0');
  }).join('');
}

export function decodeMoves(text: string): Move[] {
  if (text.length % 2 !== 0 || /[^0-9a-z]/.test(text)) throw new Error('Not a move log');
  return Array.from({ length: text.length / 2 }, (_, i) => {
    const code = Number.parseInt(text.slice(i * 2, i * 2 + 2), 36);
    const a = code >> 2;
    const dir = code & 3;
    if (code > SG_CELLS * 4 - 1 || !lands(a, dir)) throw new Error('A logged swap leaves the board');
    return { a, b: a + OFFSETS[dir] };
  });
}

export interface Splash {
  /** 0-based swap number. */
  index: number;
  before: SgState;
  after: SgState;
  steps: Step[];
  tally: MoveTally;
  finalScore: number;
}

/** More points first, then the longer chain; the earlier swap keeps a tie. */
export const splashBeats = (a: Pick<MoveTally, 'points' | 'chains'>, b: Pick<MoveTally, 'points' | 'chains'>): boolean =>
  a.points > b.points || (a.points === b.points && a.chains > b.chains);

/** The best swap of a dip; null when the log does not fit the board (or is empty). */
export function bestCascade(seed: number, moves: readonly Move[]): Splash | null {
  let state = createState(freePlayLevel(seed, TIDE_MOVES), seed);
  let best: Omit<Splash, 'finalScore'> | null = null;
  for (const [index, move] of moves.entries()) {
    const r = applyMove(state, move);
    if (!r.tally.valid) return null;
    if (!best || splashBeats(r.tally, best.tally)) best = { index, before: state, after: r.state, steps: r.steps, tally: r.tally };
    state = r.state;
  }
  return best && { ...best, finalScore: state.score };
}

/** The board a seed starts from, as text: both players of a challenge get the same one. */
export const tideStart = (seed: number): string => serializeState(createState(freePlayLevel(seed, TIDE_MOVES), seed));

/** `arcade-seaglass-duel.tides` / `<challengeId>.<memberId>`: written once per better dip, by that member only. */
export interface TideLogDoc { v: 1; challengeId: string; seed: number; rules: number; score: number; moves: string }
/** A finished dip of mine, kept on this device until its challenge asks for it. */
export interface LocalRun { seed: number; rules: number; score: number; moves: string }

/** The splash of a stored log, only when the log is a true record of that dip. */
export function verifyLog(log: LocalRun | null | undefined, want: { seed: number; score: number }): Splash | null {
  if (!log || log.rules !== RULES_VERSION || log.seed !== want.seed || log.score !== want.score) return null;
  try {
    const splash = bestCascade(log.seed, decodeMoves(log.moves));
    return splash && splash.finalScore === log.score ? splash : null;
  } catch {
    return null;
  }
}

export const RUNS_KEPT = 12;
/** Newest first. */
export const rememberRun = (runs: readonly LocalRun[], run: LocalRun): LocalRun[] => [run, ...runs].slice(0, RUNS_KEPT);

export const logId = (challengeId: string, memberId: string): string => `${challengeId}.${memberId}`;

interface ViewLike { id: string; seed: number; rulesVersion: number; mine?: { score: number } }

/** The logs of mine that are on this device, belong to one of these challenges and are not stored yet. */
export function logsToPublish(
  views: readonly ViewLike[],
  localRuns: readonly LocalRun[],
  tides: ReadonlyArray<{ id: string; data: Pick<TideLogDoc, 'score'> }>,
  myId: string,
): Array<{ id: string; data: TideLogDoc }> {
  const out = new Map<string, TideLogDoc>();
  for (const view of views) {
    const { mine } = view;
    if (!mine) continue;
    const id = logId(view.id, myId);
    if (out.has(id) || tides.some((doc) => doc.id === id && doc.data.score === mine.score)) continue;
    const run = localRuns.find((r) => r.seed === view.seed && r.rules === view.rulesVersion && r.score === mine.score);
    if (run) out.set(id, { v: 1, challengeId: view.id, seed: run.seed, rules: run.rules, score: run.score, moves: run.moves });
  }
  return [...out].map(([id, data]) => ({ id, data }));
}
