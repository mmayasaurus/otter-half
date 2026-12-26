import { describe, expect, it } from 'vitest';
import { VOYAGE_LEVELS, botMove, createState, serializeState, sgRng, type Move, type SgState } from '@/kits/arcade-seaglass-kit';
import {
  applyAttemptMove, newAttempt, newDipAsks, packAttempt, remainingText, replaceNeedsConfirm, takeBackLoses, tideAttemptKey, unpackAttempt,
} from './attempt';
import { RULES_VERSION } from './constants';

const rng = sgRng(9);
const next = (s: SgState): Move => botMove(s, rng, 1)!;
/** The first neighbouring pair that does not make a match. */
function dud(s: SgState): Move {
  for (let a = 0; a < 55; a++) {
    if (a % 7 === 6) continue;
    const r = applyAttemptMove({ ...newAttempt(1, VOYAGE_LEVELS[0], 'rolling', 1), state: s }, { a, b: a + 1 });
    if (!r.counted) return { a, b: a + 1 };
  }
  throw new Error('every swap matched');
}

describe('an attempt', () => {
  it('starts with the comfort-adjusted moves', () => {
    expect(newAttempt(1, VOYAGE_LEVELS[0], 'calm', 3).state.movesLeft).toBe(VOYAGE_LEVELS[0].moves + 5);
  });
  it('spends nothing on an invalid swap', () => {
    const run = newAttempt(1, VOYAGE_LEVELS[0], 'rolling', 3);
    const r = applyAttemptMove(run, dud(run.state));
    expect(r.counted).toBe(false);
    expect(r.run).toBe(run);
    expect(r.steps[0].t).toBe('invalid');
  });
  it('survives a save and a restore exactly', () => {
    let run = newAttempt(6, VOYAGE_LEVELS[5], 'calm', 77);
    for (let i = 0; i < 3; i++) run = applyAttemptMove(run, next(run.state)).run;
    const back = unpackAttempt(JSON.parse(JSON.stringify(packAttempt(run))))!;
    expect(serializeState(back.state)).toBe(serializeState(run.state));
    expect(back).toMatchObject({ level: 6, comfort: 'calm', bestMove: run.bestMove, longestChain: run.longestChain });
    const move = next(run.state);
    expect(serializeState(applyAttemptMove(back, move).run.state)).toBe(serializeState(applyAttemptMove(run, move).run.state));
  });
  it('sets aside boards from other rules or that cannot be read', () => {
    const doc = packAttempt(newAttempt(1, VOYAGE_LEVELS[0], 'rolling', 3));
    expect(unpackAttempt({ ...doc, rv: RULES_VERSION + 1 })).toBeNull();
    expect(unpackAttempt({ ...doc, state: 'nonsense' })).toBeNull();
    expect(unpackAttempt(undefined)).toBeNull();
  });
  it('asks before replacing another level only once three moves were made', () => {
    let run = newAttempt(1, VOYAGE_LEVELS[12], 'rolling', 5);
    run = { ...run, level: 13 };
    expect(replaceNeedsConfirm(run, 14)).toBe(false);
    for (let i = 0; i < 3; i++) run = applyAttemptMove(run, next(run.state)).run;
    expect(replaceNeedsConfirm(run, 13)).toBe(false);
    expect(replaceNeedsConfirm(run, 14)).toBe(run.state.status === 'playing');
    expect(replaceNeedsConfirm(null, 14)).toBe(false);
  });
  it('taking a board back asks only about moves or boards that would be lost', () => {
    const start = { ...newAttempt(13, VOYAGE_LEVELS[12], 'rolling', 5), rescueId: 'r1', wheelUsed: true };
    const sent = serializeState(start.state);
    const stored = unpackAttempt(JSON.parse(JSON.stringify(packAttempt(start))));
    expect(takeBackLoses(stored, 'r1', sent)).toBeNull();
    const one = applyAttemptMove(start, next(start.state)).run;
    expect(takeBackLoses(one, 'r1', sent)).toBe('moves');              // even a single move made since
    expect(takeBackLoses(one, 'r2', sent)).toBeNull();
    let run = one;
    for (let i = 0; i < 2; i++) run = applyAttemptMove(run, next(run.state)).run;
    if (run.state.status === 'playing') expect(takeBackLoses(run, 'r2', sent)).toBe('board');
    expect(takeBackLoses(null, 'r1', sent)).toBeNull();
  });
  it('a new dip asks only about a begun one that is not over', () => {
    const state = createState(VOYAGE_LEVELS[0], 1);
    expect(newDipAsks(null)).toBe(false);
    expect(newDipAsks({ state: { ...state, movesMade: 2 } })).toBe(false);
    expect(newDipAsks({ state: { ...state, movesMade: 3 } })).toBe(true);
    expect(newDipAsks({ state: { ...state, movesMade: 15, movesLeft: 0 } })).toBe(false);
  });
  it('names saved tide runs by context', () => {
    expect(tideAttemptKey({ kind: 'free' })).toBe('tide.free');
    expect(tideAttemptKey({ kind: 'daily', raftDay: '2026-05-01' })).toBe('tide.d-2026-05-01');
    expect(tideAttemptKey({ kind: 'challenge', challengeId: 'x1' })).toBe('tide.c-x1');
  });
});

describe('remainingText', () => {
  const base = createState(VOYAGE_LEVELS[0], 1);
  const withGoals = (objectives: SgState['level']['objectives'], progress: number[], score = 0): SgState =>
    ({ ...base, score, progress, level: { ...base.level, objectives } });
  it('names points and glass', () => {
    expect(remainingText(withGoals([{ kind: 'score', target: 1200 }], [0], 0))).toBe('1,200 points short');
    expect(remainingText(withGoals([{ kind: 'collect', glass: 0, count: 10 }], [6]))).toMatch(/^4 \w+ glass to go$/);
  });
  it('picks the goal with the smallest share left', () => {
    const s = withGoals([{ kind: 'collect', glass: 0, count: 10 }, { kind: 'sink-anchors', count: 4 }], [1, 3]);
    expect(remainingText(s)).toBe('1 anchor still afloat');
  });
  it('counts sand cells', () => {
    const s = createState(VOYAGE_LEVELS[5], 1);
    const cells = s.cells.filter((c) => c.sand > 0).length;
    expect(remainingText(s)).toBe(`${cells} sand tiles to go`);
  });
  it('says nothing when everything is met', () => {
    expect(remainingText(withGoals([{ kind: 'collect', glass: 0, count: 2 }], [2]))).toBeNull();
  });
});
