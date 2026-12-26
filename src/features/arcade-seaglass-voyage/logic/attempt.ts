// One board for one level (or one Tide 15 run): start, move, save, restore, and the kind "what was left" line.
import {
  SG_GLASS, applyMove, createState, deserializeState, objectiveStatus, serializeState,
  type LevelDef, type Move, type MoveTally, type SgState, type Step,
} from '@/kits/arcade-seaglass-kit';
import { KEEP_ASK_MOVES, RULES_VERSION, type Comfort } from './constants';
import { withComfort } from './levels';
import type { AttemptDoc, TideContext } from './types';

/** An attempt in memory: the saved document with the board unpacked. */
export interface AttemptRun extends Omit<AttemptDoc, 'state'> { state: SgState; }

export function newAttempt(n: number, level: LevelDef, comfort: Comfort, seed: number): AttemptRun {
  return {
    slot: 'voyage', level: n, seed, rv: RULES_VERSION, comfort,
    state: createState(withComfort(level, comfort), seed),
    activeMs: 0, wheelUsed: false, helped: false, bestMove: 0, longestChain: 0,
  };
}

export interface AttemptStep { run: AttemptRun; steps: Step[]; tally: MoveTally; counted: boolean; }

/** Apply a move. An invalid swap leaves the attempt untouched and spends nothing. */
export function applyAttemptMove(run: AttemptRun, move: Move): AttemptStep {
  const r = applyMove(run.state, move);
  if (!r.tally.valid || r.steps[0]?.t === 'invalid') return { run, steps: r.steps, tally: r.tally, counted: false };
  return {
    run: { ...run, state: r.state, bestMove: Math.max(run.bestMove, r.tally.points), longestChain: Math.max(run.longestChain, r.tally.chains) },
    steps: r.steps, tally: r.tally, counted: true,
  };
}

export function packAttempt(run: AttemptRun): AttemptDoc {
  const doc: AttemptDoc = {
    slot: run.slot, seed: run.seed, rv: run.rv, comfort: run.comfort, state: serializeState(run.state),
    activeMs: Math.round(run.activeMs), wheelUsed: run.wheelUsed, helped: run.helped,
    bestMove: run.bestMove, longestChain: run.longestChain,
  };
  if (run.level !== undefined) doc.level = run.level;
  if (run.context) doc.context = run.context;
  if (run.rescueId) doc.rescueId = run.rescueId;
  if (run.runId) doc.runId = run.runId;
  return doc;
}

/** null when the saved board is from other rules or cannot be read: it is set aside quietly. */
export function unpackAttempt(doc: AttemptDoc | null | undefined): AttemptRun | null {
  if (!doc || typeof doc.state !== 'string' || doc.rv !== RULES_VERSION) return null;
  try {
    const { state: packed, ...rest } = doc;
    return { ...rest, state: deserializeState(packed) };
  } catch {
    return null;
  }
}

/** Starting level n over a saved board of another level asks first, unless that board has barely begun. */
export function replaceNeedsConfirm(saved: Pick<AttemptRun, 'level' | 'state'> | null | undefined, n: number): boolean {
  if (!saved || saved.level === undefined || saved.level === n) return false;
  return saved.state.status === 'playing' && saved.state.movesMade >= KEEP_ASK_MOVES;
}

/**
 * What taking a returned board would throw away. The board that went out is the one coming back, so replacing it is
 * no loss, unless it has been sailed on since: then those `moves` go. Any other `board` counts once it was begun in earnest.
 */
export function takeBackLoses(saved: AttemptRun | null | undefined, rid: string, sent: string | undefined): 'moves' | 'board' | null {
  if (!saved || saved.level === undefined || saved.state.status !== 'playing') return null;
  if (saved.rescueId === rid) return serializeState(saved.state) === sent ? null : 'moves';
  return saved.state.movesMade >= KEEP_ASK_MOVES ? 'board' : null;
}

/** A new dip over a begun, unfinished one asks first, by the same rule as the levels. */
export function newDipAsks(kept: Pick<AttemptRun, 'state'> | null | undefined): boolean {
  return !!kept && kept.state.status === 'playing' && kept.state.movesLeft > 0 && kept.state.movesMade >= KEEP_ASK_MOVES;
}

export function tideAttemptKey(ctx: TideContext): string {
  if (ctx.kind === 'daily') return `tide.d-${ctx.raftDay}`;
  if (ctx.kind === 'challenge') return `tide.c-${ctx.challengeId}`;
  return 'tide.free';
}

const nf = (n: number) => n.toLocaleString('en-US');
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Names the nearest unmet objective when the moves run out; null when nothing can be said. */
export function remainingText(state: SgState): string | null {
  let best: { frac: number; text: string } | null = null;
  let statuses: ReturnType<typeof objectiveStatus>;
  try { statuses = objectiveStatus(state); } catch { return null; }
  for (const s of statuses) {
    if (s.met) continue;
    const o = s.objective;
    let left = Math.max(0, s.goal - s.done);
    let text: string;
    if (o.kind === 'score') text = `${nf(left)} ${plural(left, 'point', 'points')} short`;
    else if (o.kind === 'collect') text = `${nf(left)} ${SG_GLASS[o.glass] ?? ''} glass to go`.replace('  ', ' ');
    else if (o.kind === 'clear-sand') {
      const cells = state.cells.reduce((sum, c) => sum + (c.sand > 0 ? 1 : 0), 0);
      if (cells === 0) continue;
      left = Math.max(left, 1);
      text = `${cells} sand ${plural(cells, 'tile', 'tiles')} to go`;
    } else if (o.kind === 'sink-anchors') text = `${left} ${plural(left, 'anchor', 'anchors')} still afloat`;
    else text = `${left} ${plural(left, 'barnacle', 'barnacles')} left`;
    if (left <= 0) continue;
    const frac = s.goal > 0 ? left / s.goal : 1;
    if (!best || frac < best.frac) best = { frac, text };
  }
  return best ? best.text : null;
}

/** The comfort a board was dealt at, read back from its move count (a returned board travels without its attempt). */
export function comfortOfBoard(base: Pick<LevelDef, 'moves'>, dealt: Pick<LevelDef, 'moves'>): Comfort {
  if (dealt.moves > base.moves) return 'calm';
  return dealt.moves < base.moves ? 'choppy' : 'rolling';
}
