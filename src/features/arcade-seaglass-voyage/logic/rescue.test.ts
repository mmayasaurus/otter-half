import { describe, expect, it } from 'vitest';
import { VOYAGE_LEVELS, applyMove, botMove, createState, isLegalMove, serializeState, sgRng, type Move, type SgState } from '@/kits/arcade-seaglass-kit';
import { HELP_MOVES, RETURNED_KEEP_MS } from './constants';
import {
  addHelpMove, canAskWheel, canForget, canPass, effectiveStatus, helpFinished, helpMove, helpMovesLeft, isDrifted,
  isOpen, moveCaption, replayRescue, runHelp, type HelpRun,
} from './rescue';
import type { RescueDoc } from './types';

const rng = sgRng(4);
const next = (s: SgState): Move => botMove(s, rng, 1)!;
const board = (): SgState => {                     // a long level with one move already played
  const s = createState(VOYAGE_LEVELS[12], 21);
  return applyMove(s, next(s)).state;
};
const badMove = (s: SgState): Move => {
  for (let a = 0; a < 49; a++) if (!isLegalMove(s, { a, b: a + 7 })) return { a, b: a + 7 };
  throw new Error('every swap matched');
};

describe('free moves', () => {
  it('does not count an invalid swap and leaves the board untouched', () => {
    const s = board();
    const r = helpMove(s, badMove(s));
    expect(r.counted).toBe(false);
    expect(r.state).toBe(s);
  });
  it('keeps movesLeft as sent after one, two and three moves, then refuses a fourth', () => {
    const sent = board();
    let run: HelpRun = { state: sent, moves: [] };
    for (let i = 1; i <= HELP_MOVES; i++) {
      const r = addHelpMove(run, next(run.state));
      if (!r.ok) throw new Error(r.why);
      run = r.run;
      expect(run.moves).toHaveLength(i);
      expect(run.state.movesLeft).toBe(sent.movesLeft);
      expect(helpMovesLeft(run)).toBe(HELP_MOVES - i);
    }
    expect(helpFinished(run)).toBe(true);
    expect(addHelpMove(run, next(run.state))).toEqual({ ok: false, why: 'limit' });
  });
  it('accepts nothing after a clear', () => {
    const level = { ...VOYAGE_LEVELS[0], objectives: [{ kind: 'score' as const, target: 10 }] };
    const s = createState(level, 2);
    const r = addHelpMove({ state: s, moves: [] }, next(s));
    if (!r.ok) throw new Error(r.why);
    expect(r.run.state.status).toBe('won');
    expect(helpFinished(r.run)).toBe(true);
    expect(addHelpMove(r.run, { a: 0, b: 1 })).toEqual({ ok: false, why: 'finished' });
  });
  it('still works on the last move', () => {
    const s = { ...board(), movesLeft: 1 };
    const r = helpMove(s, next(s));
    expect(r.counted).toBe(true);
    if (r.state.status === 'playing') expect(r.state.movesLeft).toBe(1);
  });
});

describe('replay', () => {
  const play = () => {
    const sent = board();
    let run: HelpRun = { state: sent, moves: [] };
    for (let i = 0; i < HELP_MOVES; i++) {
      const r = addHelpMove(run, next(run.state));
      if (r.ok) run = r.run;
    }
    return { before: serializeState(sent), moves: run.moves, after: serializeState(run.state) };
  };
  it('reproduces the returned board byte for byte', () => {
    const { before, moves, after } = play();
    const replay = replayRescue(before, moves, after);
    expect(replay.faithful).toBe(true);
    expect(replay.frames).toHaveLength(HELP_MOVES);
    expect(serializeState(replay.final)).toBe(after);
    expect(serializeState(runHelp(before, moves).state)).toBe(after);
  });
  it('reports a mismatch and falls back to the returned board', () => {
    const { before, moves, after } = play();
    const replay = replayRescue(before, moves.slice(0, 2), after);
    expect(replay).toMatchObject({ faithful: false, frames: [] });
    expect(serializeState(replay.final)).toBe(after);
  });
  it('captions a move in words', () => {
    const s = board();
    const move = next(s);
    const text = moveCaption('Sam', move, helpMove(s, move).steps);
    expect(text).toMatch(/^Sam swapped two tiles (in row \d|between rows \d and \d) and cleared \d+ glass/);
  });
});

describe('who may ask', () => {
  const ok = { hasPartner: true, status: 'playing' as const, movesLeft: 5, wheelUsed: false, otherOpenWheel: false };
  it('take the wheel', () => {
    expect(canAskWheel(ok)).toEqual({ ok: true });
    expect(canAskWheel({ ...ok, movesLeft: 1 })).toEqual({ ok: true });
    expect(canAskWheel({ ...ok, hasPartner: false })).toEqual({ ok: false, why: 'no-partner' });
    expect(canAskWheel({ ...ok, wheelUsed: true })).toEqual({ ok: false, why: 'used' });
    expect(canAskWheel({ ...ok, otherOpenWheel: true })).toEqual({ ok: false, why: 'other-open' });
    expect(canAskWheel({ ...ok, status: 'lost' })).toEqual({ ok: false, why: 'not-playing' });
    expect(canAskWheel({ ...ok, movesLeft: 0 })).toEqual({ ok: false, why: 'no-moves' });
  });
  it('pass the level', () => {
    expect(canPass({ hasPartner: true, cleared: false, openPass: false })).toEqual({ ok: true });
    expect(canPass({ hasPartner: false, cleared: false, openPass: false })).toEqual({ ok: false, why: 'no-partner' });
    expect(canPass({ hasPartner: true, cleared: true, openPass: true })).toEqual({ ok: false, why: 'cleared' });
    expect(canPass({ hasPartner: true, cleared: false, openPass: true })).toEqual({ ok: false, why: 'already' });
  });
});

describe('drifting', () => {
  const r: RescueDoc = { kind: 'wheel', level: 1, from: 'a', status: 'open', createdAt: 0, expiresAt: 1000 };
  it('drifts just after its last moment', () => {
    expect(isDrifted(r, 1000)).toBe(false);
    expect(isDrifted(r, 1001)).toBe(true);
    expect(isDrifted({ ...r, status: 'returned' }, 5000)).toBe(false);
    expect(effectiveStatus(r, 1001)).toBe('drifted');
    expect(isOpen(r, 1000)).toBe(true);
  });
  it('is tidied away once old and finished', () => {
    const late = RETURNED_KEEP_MS + 2000;
    expect(canForget({ ...r, status: 'cancelled' }, 10)).toBe(false);
    expect(canForget({ ...r, status: 'cancelled' }, late)).toBe(true);
    expect(canForget(r, late)).toBe(true);
    expect(canForget({ ...r, status: 'returned', returnedAt: 100 }, late)).toBe(false);
    expect(canForget({ ...r, status: 'returned', returnedAt: 100, seen: true }, late)).toBe(true);
  });
});
